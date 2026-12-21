// Textes partagés : tout ce que voit l'utilisateur est formulé en langage simple ici.
export const CATEGORY = {
  missing_dependency: { label: "Dépendance", title: "Une dépendance manque ou n'est pas compatible" },
  test_failure: { label: "Tests", title: "Un ou plusieurs tests échouent" },
  lint_error: { label: "Qualité du code", title: "Le contrôle de qualité du code a échoué" },
  build_error: { label: "Compilation", title: "Le projet ne compile pas" },
  config_error: { label: "Configuration", title: "La configuration est incorrecte ou incomplète" },
  timeout_network: { label: "Réseau", title: "Un service externe n'a pas répondu" },
  auth_error: { label: "Accès refusé", title: "L'accès a été refusé" },
  deploy_failure: { label: "Déploiement", title: "Le déploiement a échoué" },
  out_of_memory: { label: "Mémoire", title: "Le programme a manqué de mémoire" },
  unknown: { label: "Non reconnu", title: "L'agent ne reconnaît pas cette erreur" },
};
export const category = (c) => CATEGORY[c] || { label: c, title: c };

export const STATUS = {
  resolved_auto: { label: "Traité par l'agent", tone: "good", icon: "check" },
  awaiting_approval: { label: "À valider", tone: "warn", icon: "clock" },
  no_action: { label: "À corriger par vous", tone: "neutral", icon: "user" },
  executed: { label: "Validé et exécuté", tone: "good", icon: "check" },
  rejected: { label: "Refusé", tone: "neutral", icon: "x" },
  failed: { label: "Action échouée", tone: "bad", icon: "alert" },
};

export const ACTION = {
  none: { label: "Aucune action", icon: "user" },
  rerun_job: { label: "Relancer le job", icon: "refresh" },
  open_pr: { label: "Ouvrir une pull request", icon: "pr" },
  rollback: { label: "Revenir à la version précédente", icon: "undo" },
};

export const RISK = { none: "aucun risque", low: "risque faible", medium: "risque moyen", high: "risque élevé" };

export const METHOD = { rules: "règles", model: "modèle entraîné", both: "règles et modèle d'accord" };

export const ENVIRONMENT = { dev: "Développement", staging: "Préproduction", production: "Production" };

export const EVENT = {
  diagnosed: "Diagnostic posé",
  action_auto: "Action automatique",
  action_failed: "Action échouée",
  approval_requested: "Validation demandée",
  approved_and_executed: "Approuvé et exécuté",
  approved_but_failed: "Approuvé, mais échec",
  rejected: "Refusé",
};

export const TOOL = {
  fetch_logs: "Lecture du log",
  analyze_logs: "Diagnostic",
  explain_with_llm: "Explication par LLM",
  policy: "Règles de sécurité",
};

export const pct = (x, digits = 0) =>
  typeof x === "number" ? `${(x * 100).toLocaleString("fr-FR", { maximumFractionDigits: digits })} %` : "—";

export const sureness = (c) =>
  c === 0 ? "Aucune certitude" : c >= 0.85 ? "Très sûr" : c >= 0.7 ? "Plutôt sûr" : "Peu sûr";

export function timeAgo(iso) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (Number.isNaN(s)) return "";
  if (s < 10) return "à l'instant";
  if (s < 60) return `il y a ${s} s`;
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return new Date(iso).toLocaleDateString("fr-FR");
}

const DO = { none: "ne rien faire", rerun_job: "relancer le job", open_pr: "ouvrir une pull request avec le correctif",
  rollback: "revenir à la version précédente" };
const de = (verb) => (/^[aeiouyéè]/.test(verb) ? `d'${verb}` : `de ${verb}`);

// Phrase qui résume ce qui se passe maintenant pour un incident.
export function nextStep({ status, diagnosis: d, decision, action_result: r }) {
  const action = DO[d.recommended_action];
  const simulated = r?.simulated ? " C'est une simulation : rien n'a été modifié." : "";
  if (status === "awaiting_approval") return `L'agent propose ${de(action)}. ${decision.reason}`;
  if (status === "resolved_auto") return `L'agent a décidé ${de(action)}.${simulated}`;
  if (status === "executed") return `Vous avez accepté ${de(action)}.${simulated}`;
  if (status === "rejected") return `Vous avez refusé ${de(action)}. Rien n'a été exécuté.`;
  if (status === "failed") return `L'agent n'a pas pu ${action} : ${r?.error || "erreur inconnue"}.`;
  if (d.abstained) return "L'agent préfère s'abstenir plutôt que se tromper. Consultez le log complet.";
  if (d.category === "auth_error") return "L'agent ne touche jamais aux secrets : cette correction vous revient.";
  return "L'agent n'agit pas seul sur ce type d'erreur : la correction vous revient.";
}

// Détails d'un événement du journal, en clair.
export function eventText(d = {}) {
  const parts = [];
  if (d.category) parts.push(category(d.category).label);
  if (typeof d.confidence === "number") parts.push(`confiance ${pct(d.confidence)}`);
  if (d.action) parts.push(ACTION[d.action]?.label || d.action);
  if (d.simulated) parts.push("simulation, rien n'a été modifié");
  if (d.error) parts.push(d.error);
  if (d.reason) parts.push(d.reason);
  return parts.join(", ");
}

// Noms lisibles des exemples fournis avec le projet.
const EXAMPLE = {
  "run-bad-config": "Configuration invalide",
  "run-deploy-crash": "Déploiement en échec",
  "run-expired-token": "Jeton expiré",
  "run-failing-test": "Test en échec",
  "run-flaky-network": "Réseau instable",
  "run-lint": "Style de code",
  "run-missing-dep": "Dépendance manquante",
  "run-unknown": "Erreur inconnue",
};
export const runName = (r) => EXAMPLE[r.id] || (r.kind === "real" ? r.repository : r.id);
// Sous-titre : le langage, et le sujet quand un même dépôt a plusieurs exemples.
export const runHint = (r, runs) =>
  r.kind !== "real" ? "" : runs.filter((x) => x.repository === r.repository).length > 1
    ? `${r.language}, ${r.id.split("-").slice(2).join(" ")}` : r.language;
