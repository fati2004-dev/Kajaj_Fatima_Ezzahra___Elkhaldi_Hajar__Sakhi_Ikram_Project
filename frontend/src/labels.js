// Libellés et couleurs partagés par l'interface.
export const STATUS = {
  resolved_auto: { label: "Résolu auto", tone: "green" },
  awaiting_approval: { label: "En attente", tone: "amber" },
  no_action: { label: "Sans action", tone: "slate" },
  executed: { label: "Exécuté", tone: "blue" },
  rejected: { label: "Rejeté", tone: "slate" },
  failed: { label: "Échec", tone: "red" },
};

export const RISK = {
  none: { label: "Aucun", tone: "slate" },
  low: { label: "Faible", tone: "green" },
  medium: { label: "Moyen", tone: "amber" },
  high: { label: "Élevé", tone: "red" },
};

export const ACTION = {
  none: "Aucune action",
  rerun_job: "Relancer le job",
  open_pr: "Ouvrir une PR",
  rollback: "Rollback",
};

export const ACTION_ICON = { none: "minus", rerun_job: "refresh", open_pr: "pr", rollback: "undo" };

export const CATEGORY = {
  auth_error: "Authentification",
  out_of_memory: "Mémoire (OOM)",
  deploy_failure: "Déploiement",
  missing_dependency: "Dépendance manquante",
  config_error: "Configuration",
  lint_error: "Lint",
  timeout_network: "Réseau / timeout",
  build_error: "Build",
  test_failure: "Tests",
  unknown: "Inconnu",
};

export const EVENT = {
  diagnosed: { label: "Diagnostic", tone: "blue" },
  action_auto: { label: "Action auto", tone: "green" },
  action_failed: { label: "Action échouée", tone: "red" },
  approval_requested: { label: "Validation demandée", tone: "amber" },
  approved_and_executed: { label: "Approuvé et exécuté", tone: "green" },
  approved_but_failed: { label: "Approuvé, échec", tone: "red" },
  rejected: { label: "Rejeté", tone: "slate" },
};

export const TOOL = {
  fetch_logs: "Récupération des logs",
  analyze_logs: "Analyse par règles",
  explain_with_llm: "Explication LLM",
  policy: "Politique de sécurité",
};

export const pct = (x) => (typeof x === "number" ? `${Math.round(x * 100)} %` : "—");

export function timeAgo(iso) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (Number.isNaN(s)) return "";
  if (s < 10) return "à l'instant";
  if (s < 60) return `il y a ${s} s`;
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return new Date(iso).toLocaleDateString("fr-FR");
}
