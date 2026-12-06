"""Tests du stockage SQLite des incidents (src/store.py)."""
from src import store
from src.schemas import Decision, Diagnosis, Incident


def make_incident(incident_id: str = "inc-1", status: str = "resolved_auto") -> Incident:
    return Incident(
        id=incident_id,
        run_id="run-missing-dep",
        diagnosis=Diagnosis(
            category="missing_dependency",
            stage="install",
            confidence=0.9,
            explanation="Module manquant",
            proposed_fix="Ajouter la dépendance",
            recommended_action="open_pr",
        ),
        decision=Decision(
            risk="medium", auto_allowed=True, requires_approval=False, reason="PR relue par un humain"
        ),
        status=status,
    )


def test_get_unknown_returns_none():
    assert store.get("inexistant") is None


def test_list_all_empty():
    assert store.list_all() == []


def test_save_then_get_roundtrip():
    incident = make_incident()
    store.save(incident)
    loaded = store.get("inc-1")
    assert loaded == incident
    assert loaded.diagnosis.category == "missing_dependency"


def test_save_same_id_updates_without_duplicate():
    store.save(make_incident("inc-1", status="awaiting_approval"))
    store.save(make_incident("inc-1", status="executed"))
    items = store.list_all()
    assert len(items) == 1
    assert items[0].status == "executed"


def test_list_all_most_recent_first():
    for i in (1, 2, 3):
        store.save(make_incident(f"inc-{i}"))
    assert [i.id for i in store.list_all()] == ["inc-3", "inc-2", "inc-1"]


def test_update_keeps_arrival_order():
    for i in (1, 2, 3):
        store.save(make_incident(f"inc-{i}"))
    store.save(make_incident("inc-1", status="executed"))
    assert [i.id for i in store.list_all()] == ["inc-3", "inc-2", "inc-1"]


def test_incidents_survive_new_connection(tmp_path, monkeypatch):
    """Simule un redémarrage : même fichier SQLite, nouvelle connexion."""
    db = tmp_path / "persist.db"
    monkeypatch.setenv("AUDIT_DB", str(db))
    store.save(make_incident("inc-persist"))
    assert db.exists()
    assert store.get("inc-persist") is not None
