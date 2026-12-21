"""Boucle de l'agent : récupérer les logs -> analyser -> expliquer -> décider -> (agir)."""
import uuid
from collections import Counter

from . import actions, audit, llm, policy, store
from .analyzer import analyze, prepare_log
from .cicd import CICDClient, CICDError
from .config import Settings
from .schemas import AnalyzeRequest, Incident


class IncidentNotFound(Exception):
    pass


class InvalidState(Exception):
    pass


class Agent:
    def __init__(self, client: CICDClient, settings: Settings):
        self.client, self.settings = client, settings

    # -- outils de l'agent (chaque appel est tracé) ---------------------------------
    def handle(self, req: AnalyzeRequest) -> Incident:
        trace: list[dict] = []

        # Outil 1 : fetch_logs
        if req.log_text is not None:
            raw = req.log_text
            trace.append({"tool": "fetch_logs", "source": "request", "chars": len(raw)})
        else:
            raw = self.client.get_logs(req.run_id or "")  # peut lever CICDError
            trace.append({"tool": "fetch_logs", "source": req.run_id, "chars": len(raw)})

        # Outil 2 : analyze_logs
        diagnosis = analyze(raw, self.settings.max_log_chars)
        trace.append({"tool": "analyze_logs", "category": diagnosis.category,
                      "confidence": diagnosis.confidence, "method": diagnosis.method, "abstained": diagnosis.abstained})

        # Outil 3 (optionnel) : explain_with_llm — jamais bloquant
        tail = prepare_log(raw, self.settings.max_log_chars)
        explanation = llm.explain(diagnosis, tail, self.settings)
        trace.append({"tool": "explain_with_llm", "used": explanation is not None})

        # Décision de sécurité (les relances déjà faites sur ce run comptent pour MAX_RETRIES)
        retries = self._retries(req.run_id)
        decision = policy.decide(diagnosis.recommended_action, diagnosis.confidence, retries,
                                 self.settings)
        trace.append({"tool": "policy", "risk": decision.risk, "auto": decision.auto_allowed,
                      "retries": retries})

        incident = Incident(
            id=uuid.uuid4().hex[:8], run_id=req.run_id, environment=req.environment,
            diagnosis=diagnosis, decision=decision, status="no_action",
            llm_explanation=explanation, trace=trace, retries=retries,
        )
        audit.log_event(incident.id, "agent", "diagnosed",
                        {"category": diagnosis.category, "confidence": diagnosis.confidence})

        if decision.auto_allowed:
            ok = self._execute(incident)
            incident.status = "resolved_auto" if ok else "failed"
            audit.log_event(incident.id, "agent", "action_auto" if ok else "action_failed",
                            incident.action_result)
        elif decision.requires_approval:
            incident.status = "awaiting_approval"
            audit.log_event(incident.id, "agent", "approval_requested",
                            {"action": diagnosis.recommended_action, "reason": decision.reason})
        store.save(incident)
        return incident

    def _retries(self, run_id: str | None) -> int:
        """Nombre de relances automatiques déjà effectuées pour ce run."""
        if not run_id:
            return 0
        return sum(1 for i in store.list_all()
                   if i.run_id == run_id and i.status == "resolved_auto"
                   and i.diagnosis.recommended_action == "rerun_job")

    def _execute(self, incident: Incident) -> bool:
        """Exécute l'action ; une erreur CI/CD est enregistrée au lieu de faire planter l'API."""
        try:
            incident.action_result = actions.execute(incident, self.client, self.settings.dry_run)
            return True
        except CICDError as exc:
            incident.action_result = {"executed": False, "error": exc.message, "code": exc.code}
            return False

    # -- validation humaine -----------------------------------------------------------
    def _pending(self, incident_id: str) -> Incident:
        incident = store.get(incident_id)
        if incident is None:
            raise IncidentNotFound(incident_id)
        if incident.status != "awaiting_approval":
            raise InvalidState(f"statut actuel : {incident.status}")
        return incident

    def approve(self, incident_id: str, approver: str = "human") -> Incident:
        incident = self._pending(incident_id)
        ok = self._execute(incident)
        incident.status = "executed" if ok else "failed"
        store.save(incident)
        audit.log_event(incident.id, approver,
                        "approved_and_executed" if ok else "approved_but_failed",
                        incident.action_result)
        return incident

    def reject(self, incident_id: str, approver: str = "human") -> Incident:
        incident = self._pending(incident_id)
        incident.status = "rejected"
        store.save(incident)
        audit.log_event(incident.id, approver, "rejected", {})
        return incident

    # -- lecture / statistiques -------------------------------------------------------
    def list_incidents(self) -> list[Incident]:
        return store.list_all()

    def get_incident(self, incident_id: str) -> Incident:
        incident = store.get(incident_id)
        if incident is None:
            raise IncidentNotFound(incident_id)
        return incident

    def stats(self) -> dict:
        items = store.list_all()
        by_status = Counter(i.status for i in items)
        confidences = [i.diagnosis.confidence for i in items if not i.diagnosis.abstained]
        return {
            "total": len(items),
            "by_category": dict(Counter(i.diagnosis.category for i in items)),
            "by_status": dict(by_status),
            "auto_resolved": by_status.get("resolved_auto", 0),
            "awaiting_approval": by_status.get("awaiting_approval", 0),
            "abstentions": sum(i.diagnosis.abstained for i in items),
            "avg_confidence": round(sum(confidences) / len(confidences), 2) if confidences else 0.0,
        }
