import { Icon } from "../Icons.jsx";
import { CATEGORY, pct } from "../labels.js";
import { Badge, Empty } from "./ui.jsx";

export function Stats({ incidents }) {
  const n = incidents.length;
  const count = (f) => incidents.filter(f).length;
  const auto = count((i) => i.status === "resolved_auto");
  const awaiting = count((i) => i.status === "awaiting_approval");
  const failed = count((i) => i.status === "failed");
  const abstained = count((i) => i.diagnosis.abstained);
  const diagnosed = incidents.filter((i) => !i.diagnosis.abstained);
  const avg = diagnosed.reduce((s, i) => s + i.diagnosis.confidence, 0) / (diagnosed.length || 1);

  const cards = [
    { label: "Incidents analysés", value: n, icon: "activity", tone: "blue",
      sub: `${diagnosed.length} diagnostiqué(s)` },
    { label: "Résolus automatiquement", value: auto, icon: "zap", tone: "green",
      sub: n ? `${Math.round((auto / n) * 100)} % du total` : "—" },
    { label: "En attente de validation", value: awaiting, icon: "shield", tone: "amber",
      sub: awaiting ? "action humaine requise" : "rien en attente", alert: awaiting > 0 },
    { label: "Confiance moyenne", value: diagnosed.length ? pct(avg) : "—", icon: "gauge", tone: "violet",
      sub: `${abstained} abstention(s)${failed ? ` · ${failed} échec(s)` : ""}` },
  ];

  return (
    <div className="kpis">
      {cards.map((c) => (
        <div key={c.label} className={`kpi tone-${c.tone} ${c.alert ? "alert" : ""}`}>
          <div className="kpi-icon"><Icon name={c.icon} size={18} /></div>
          <div>
            <div className="kpi-value">{c.value}</div>
            <div className="kpi-label">{c.label}</div>
            <div className="kpi-sub">{c.sub}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function CategoryChart({ incidents }) {
  const counts = {};
  incidents.forEach((i) => { counts[i.diagnosis.category] = (counts[i.diagnosis.category] || 0) + 1; });
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="panel">
      <header className="panel-head"><h2><Icon name="chart" /> Répartition des erreurs</h2></header>
      {rows.length === 0 ? (
        <Empty icon="chart" title="Pas encore de données" text="Lancez une analyse pour alimenter le graphique." />
      ) : (
        <ul className="bars">
          {rows.map(([cat, c]) => (
            <li key={cat}>
              <span className="bar-label">{CATEGORY[cat] || cat}</span>
              <span className="bar-track">
                <span className={`bar-fill ${cat === "unknown" ? "muted-fill" : ""}`} style={{ width: `${(c / max) * 100}%` }} />
              </span>
              <span className="bar-count">{c}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const MATRIX = [
  ["refresh", "Relancer un job", "green", "Faible", "auto si confiance ≥ seuil"],
  ["pr", "Ouvrir une PR", "amber", "Moyen", "auto, jamais fusionnée"],
  ["undo", "Rollback", "red", "Élevé", "validation humaine"],
  ["alert", "Secrets / auth", "slate", "—", "escalade, aucune action"],
];

export function PolicyPanel({ health }) {
  if (!health) return null;
  const on = (v, yes, no) => (v ? yes : no);
  const settings = [
    ["Mode CI/CD", <Badge tone={health.mode === "mock" ? "slate" : "blue"}>{health.mode}</Badge>],
    ["DRY_RUN", <Badge tone={on(health.dry_run, "green", "red")}>{on(health.dry_run, "simulation", "actions réelles")}</Badge>],
    ["Actions auto", <Badge tone={on(health.auto_actions, "green", "slate")}>{on(health.auto_actions, "autorisées", "désactivées")}</Badge>],
    ["Seuil de confiance", <b>{pct(health.confidence_threshold)}</b>],
    ["Relances auto max", <b>{health.max_retries ?? "—"}</b>],
    ["Explications LLM", <Badge tone={on(health.llm_enabled, "violet", "slate")}>{on(health.llm_enabled, "activées", "règles seules")}</Badge>],
  ];
  return (
    <section className="panel">
      <header className="panel-head"><h2><Icon name="shield" /> Politique de sécurité</h2></header>
      <dl className="settings">
        {settings.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <ul className="matrix">
        {MATRIX.map(([icon, label, tone, risk, rule]) => (
          <li key={label} className={`tone-${tone}`}>
            <span className="matrix-icon"><Icon name={icon} size={14} /></span>
            <span className="grow"><b>{label}</b><small>{rule}</small></span>
            <Badge tone={tone}>{risk}</Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
