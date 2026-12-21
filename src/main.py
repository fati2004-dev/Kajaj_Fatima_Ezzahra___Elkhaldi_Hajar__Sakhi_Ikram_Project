"""API FastAPI de l'Agent DevOps. Lancer : uvicorn src.main:app --reload"""
import hashlib
import hmac
import json

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from . import audit, classifier
from .agent import Agent, IncidentNotFound, InvalidState
from .analyzer import redact
from .cicd import CICDError, get_client
from .config import get_settings
from .schemas import AnalyzeRequest, Incident


def _error(status: int, code: str, message: str, details=None) -> JSONResponse:
    body = {"error": {"code": code, "message": message}}
    if details:
        body["error"]["details"] = details
    return JSONResponse(status_code=status, content=body)


def create_app() -> FastAPI:
    settings = get_settings()
    agent = Agent(get_client(settings), settings)
    app = FastAPI(title="Agent DevOps", version="0.1.0")
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins,
                       allow_methods=["*"], allow_headers=["*"])

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError):
        details = [{"field": ".".join(map(str, e["loc"][1:])), "message": e["msg"]}
                   for e in exc.errors()]
        return _error(422, "validation_error", "Entrée invalide", details)

    @app.exception_handler(CICDError)
    async def _cicd(_: Request, exc: CICDError):
        return _error(exc.status, exc.code, exc.message)

    @app.exception_handler(IncidentNotFound)
    async def _not_found(_: Request, exc: IncidentNotFound):
        return _error(404, "incident_not_found", f"incident inconnu : {exc}")

    @app.exception_handler(InvalidState)
    async def _state(_: Request, exc: InvalidState):
        return _error(409, "invalid_state", f"action impossible ({exc})")

    @app.get("/health")
    def health():
        return {"status": "ok", "mode": settings.cicd_mode, "dry_run": settings.dry_run,
                "auto_actions": settings.auto_actions,
                "confidence_threshold": settings.confidence_threshold,
                "max_retries": settings.max_retries,
                "llm_enabled": bool(settings.anthropic_api_key),
                "model_loaded": classifier.available()}

    @app.get("/runs")
    def runs() -> list[str]:
        return agent.client.list_runs()

    @app.get("/runs/details")
    def run_details() -> list[dict]:
        """Runs avec leur provenance (vrai log public ou scénario simulé)."""
        return agent.client.describe_runs()

    @app.get("/model")
    def model_card():
        """Fiche du modèle : données d'entraînement et performances mesurées."""
        return {"loaded": classifier.available(), "metrics": classifier.metrics()}

    @app.get("/stats")
    def stats():
        return agent.stats()

    @app.get("/runs/{run_id}/logs")
    def run_logs(run_id: str, tail: int = 200):
        """Aperçu du log (secrets masqués, dernières lignes seulement)."""
        lines = redact(agent.client.get_logs(run_id)).splitlines()
        tail = max(1, min(tail, 2000))
        return {"run_id": run_id, "total_lines": len(lines), "lines": lines[-tail:]}

    @app.post("/analyze", response_model=Incident)
    def analyze_run(req: AnalyzeRequest):
        return agent.handle(req)

    @app.get("/incidents", response_model=list[Incident])
    def incidents():
        return agent.list_incidents()

    @app.get("/incidents/{incident_id}", response_model=Incident)
    def incident(incident_id: str):
        return agent.get_incident(incident_id)

    @app.post("/incidents/{incident_id}/approve", response_model=Incident)
    def approve(incident_id: str):
        return agent.approve(incident_id)

    @app.post("/incidents/{incident_id}/reject", response_model=Incident)
    def reject(incident_id: str):
        return agent.reject(incident_id)

    @app.get("/audit")
    def audit_log(limit: int = 100):
        return audit.list_events(max(1, min(limit, 500)))

    @app.post("/webhook/github")
    async def github_webhook(request: Request):
        """GitHub nous prévient quand un workflow se termine : c'est la SURVEILLANCE automatique."""
        body = await request.body()
        secret = settings.github_webhook_secret
        if not secret:
            raise CICDError("webhook_disabled", "GITHUB_WEBHOOK_SECRET non configuré", 503)
        expected = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(request.headers.get("X-Hub-Signature-256", ""), expected):
            raise CICDError("invalid_signature", "signature du webhook invalide", 401)
        if request.headers.get("X-GitHub-Event") != "workflow_run":
            return {"ignored": True, "reason": "événement non géré"}
        try:
            payload = json.loads(body)
            run = payload["workflow_run"]
        except (ValueError, KeyError):
            raise CICDError("bad_payload", "payload GitHub invalide", 400) from None
        if payload.get("action") != "completed" or run.get("conclusion") != "failure":
            return {"ignored": True, "reason": "run non échoué"}
        req = AnalyzeRequest(run_id=str(run["id"]), environment="staging")
        incident = await run_in_threadpool(agent.handle, req)
        return {"ignored": False, "incident_id": incident.id, "status": incident.status}

    return app


app = create_app()
