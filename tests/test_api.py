import pytest
from fastapi.testclient import TestClient

from src.main import create_app


@pytest.fixture
def client():
    return TestClient(create_app())


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_analyze_missing_dependency_auto_pr(client):
    r = client.post("/analyze", json={"run_id": "run-missing-dep"})
    body = r.json()
    assert r.status_code == 200
    assert body["diagnosis"]["category"] == "missing_dependency"
    assert body["status"] == "resolved_auto"


def test_rollback_requires_then_gets_approval(client):
    inc = client.post("/analyze", json={"run_id": "run-deploy-crash", "environment": "production"}).json()
    assert inc["status"] == "awaiting_approval"
    done = client.post(f"/incidents/{inc['id']}/approve").json()
    assert done["status"] == "executed" and done["action_result"]["simulated"] is True
    assert client.post(f"/incidents/{inc['id']}/approve").status_code == 409


def test_reject(client):
    inc = client.post("/analyze", json={"run_id": "run-deploy-crash"}).json()
    assert client.post(f"/incidents/{inc['id']}/reject").json()["status"] == "rejected"


def test_validation_errors_have_stable_format(client):
    for payload in ({}, {"log_text": "   "}):
        r = client.post("/analyze", json=payload)
        assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"


def test_unknown_run_is_404(client):
    r = client.post("/analyze", json={"run_id": "nope"})
    assert r.status_code == 404 and r.json()["error"]["code"] == "run_not_found"


def test_path_traversal_blocked(client):
    assert client.post("/analyze", json={"run_id": "../../.env"}).status_code == 404


def test_unknown_incident(client):
    assert client.get("/incidents/zzz").json()["error"]["code"] == "incident_not_found"


def test_audit_trail_is_written(client):
    client.post("/analyze", json={"run_id": "run-deploy-crash"})
    events = [e["event"] for e in client.get("/audit").json()]
    assert "diagnosed" in events and "approval_requested" in events


def test_secret_never_returned_in_evidence(client):
    body = client.post("/analyze", json={"run_id": "run-expired-token"}).json()
    assert "abcdefghijklmnopqrstuvwxyz123456" not in str(body)


def test_auto_rerun_stops_after_max_retries(client):
    statuses = [client.post("/analyze", json={"run_id": "run-flaky-network"}).json()["status"]
                for _ in range(3)]
    assert statuses == ["resolved_auto", "resolved_auto", "awaiting_approval"]  # MAX_RETRIES=2


def test_failed_action_is_recorded_not_crashing(client, monkeypatch):
    from src.cicd import CICDError, MockClient

    def boom(*_a, **_k):
        raise CICDError("not_implemented", "open_pr indisponible", 501)

    monkeypatch.setenv("DRY_RUN", "false")
    monkeypatch.setattr(MockClient, "open_pr", boom)
    app_client = TestClient(create_app())
    r = app_client.post("/analyze", json={"run_id": "run-missing-dep"})
    assert r.status_code == 200
    assert r.json()["status"] == "failed" and r.json()["action_result"]["code"] == "not_implemented"


def test_run_logs_preview_is_redacted(client):
    body = client.get("/runs/run-expired-token/logs").json()
    assert body["lines"] and "abcdefghijklmnopqrstuvwxyz123456" not in str(body)
    assert client.get("/runs/nope/logs").status_code == 404


def test_health_exposes_policy_settings(client):
    body = client.get("/health").json()
    assert {"confidence_threshold", "max_retries", "llm_enabled"} <= body.keys()


def test_incidents_survive_restart(client):
    inc = client.post("/analyze", json={"run_id": "run-missing-dep"}).json()
    fresh = TestClient(create_app())  # nouveau serveur, même base
    assert fresh.get(f"/incidents/{inc['id']}").json()["id"] == inc["id"]


def test_stats(client):
    client.post("/analyze", json={"run_id": "run-missing-dep"})
    client.post("/analyze", json={"run_id": "run-deploy-crash"})
    stats = client.get("/stats").json()
    assert stats["total"] == 2 and stats["awaiting_approval"] == 1 and stats["auto_resolved"] == 1


def _signed(body: bytes, secret: str) -> dict:
    import hashlib
    import hmac

    sig = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return {"X-Hub-Signature-256": sig, "X-GitHub-Event": "workflow_run"}


def test_webhook_rejects_bad_signature(monkeypatch):
    monkeypatch.setenv("GITHUB_WEBHOOK_SECRET", "s3cret")
    c = TestClient(create_app())
    r = c.post("/webhook/github", content=b"{}", headers={"X-Hub-Signature-256": "sha256=bad"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "invalid_signature"


def test_webhook_disabled_without_secret(client):
    assert client.post("/webhook/github", content=b"{}").status_code == 503


def test_webhook_failed_run_creates_incident(monkeypatch):
    import json

    monkeypatch.setenv("GITHUB_WEBHOOK_SECRET", "s3cret")
    c = TestClient(create_app())
    body = json.dumps({"action": "completed",
                       "workflow_run": {"id": "run-missing-dep", "conclusion": "failure"}}).encode()
    r = c.post("/webhook/github", content=body, headers=_signed(body, "s3cret"))
    assert r.status_code == 200 and r.json()["ignored"] is False
    assert c.get("/stats").json()["total"] == 1


def test_webhook_ignores_successful_run(monkeypatch):
    import json

    monkeypatch.setenv("GITHUB_WEBHOOK_SECRET", "s3cret")
    c = TestClient(create_app())
    body = json.dumps({"action": "completed",
                       "workflow_run": {"id": "1", "conclusion": "success"}}).encode()
    r = c.post("/webhook/github", content=body, headers=_signed(body, "s3cret"))
    assert r.json()["ignored"] is True
