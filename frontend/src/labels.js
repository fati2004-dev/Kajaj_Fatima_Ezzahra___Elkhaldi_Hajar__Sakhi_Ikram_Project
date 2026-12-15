// Textes affichés à l'écran : on traduit les codes de l'API en français lisible.
export const CATEGORY = {
  missing_dependency: "Dépendance manquante",
  test_failure: "Test cassé",
  config_error: "Configuration erronée",
  auth_error: "Authentification",
  timeout_network: "Réseau / timeout",
  lint_error: "Erreur de lint",
  build_error: "Erreur de build",
  deploy_failure: "Déploiement échoué",
  out_of_memory: "Mémoire insuffisante",
  unknown: "Inconnu (abstention)",
};

export const ACTION = {
  none: "Aucune action",
  rerun_job: "Relancer le job",
  open_pr: "Ouvrir une PR",
  rollback: "Rollback",
};

export const STATUS = {
  resolved_auto: { label: "Traité automatiquement", tone: "green" },
  awaiting_approval: { label: "En attente de validation", tone: "amber" },
  executed: { label: "Exécuté après validation", tone: "blue" },
  rejected: { label: "Rejeté", tone: "slate" },
  no_action: { label: "Aucune action", tone: "slate" },
};

export const RISK = {
  none: { label: "Aucun risque", tone: "slate" },
  low: { label: "Risque faible", tone: "green" },
  medium: { label: "Risque moyen", tone: "amber" },
  high: { label: "Risque élevé", tone: "red" },
};

export const TONES = {
  green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  red: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  blue: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  slate: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};
