import { useMemo, useState } from "react";
import { Icon } from "../Icons.jsx";
import { ACTION, ACTION_ICON, CATEGORY, timeAgo } from "../labels.js";
import { ConfidenceBar, Empty, EnvTag, StatusBadge } from "./ui.jsx";

const FILTERS = [
  ["all", "Tous"],
  ["awaiting_approval", "En attente"],
  ["resolved_auto", "Résolus auto"],
  ["executed", "Exécutés"],
  ["failed", "Échecs"],
  ["closed", "Clos"],
];

const matchStatus = (i, f) =>
  f === "all" || (f === "closed" ? ["no_action", "rejected"].includes(i.status) : i.status === f);

export default function IncidentList({ incidents, selectedId, threshold, onSelect, onDecide }) {
  const [filter, setFilter] = useState("all");
  const [risk, setRisk] = useState("all");
  const [q, setQ] = useState("");

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map(([f]) => [f, incidents.filter((i) => matchStatus(i, f)).length])),
    [incidents],
  );

  const needle = q.trim().toLowerCase();
  const list = incidents.filter((i) =>
    matchStatus(i, filter) &&
    (risk === "all" || i.decision.risk === risk) &&
    (!needle || [i.id, i.run_id, i.environment, i.diagnosis.category, CATEGORY[i.diagnosis.category]]
      .join(" ").toLowerCase().includes(needle)));

  return (
    <section className="panel">
      <header className="panel-head">
        <div>
          <h2><Icon name="activity" /> Incidents</h2>
          <p className="muted">Cliquez sur un incident pour voir le diagnostic complet.</p>
        </div>
        <div className="toolbar">
          <label className="search">
            <Icon name="search" size={14} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher…" />
          </label>
          <select value={risk} onChange={(e) => setRisk(e.target.value)} aria-label="Filtrer par risque">
            <option value="all">Tous risques</option>
            <option value="high">Élevé</option>
            <option value="medium">Moyen</option>
            <option value="low">Faible</option>
            <option value="none">Aucun</option>
          </select>
        </div>
      </header>

      <div className="tabs-inline">
        {FILTERS.map(([f, label]) => (
          <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>
            {label}<span className="count">{counts[f]}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Empty icon="inbox" title={incidents.length ? "Aucun incident ne correspond" : "Aucun incident"}
          text={incidents.length ? "Modifiez les filtres ou la recherche." : "Lancez une analyse pour commencer."} />
      ) : (
        <div className="incidents">
          {list.map((i) => {
            const a = i.diagnosis.recommended_action;
            return (
              <article key={i.id} role="button" tabIndex={0}
                className={`incident risk-${i.decision.risk} ${selectedId === i.id ? "selected" : ""}`}
                onClick={() => onSelect(i.id)}
                onKeyDown={(e) => e.key === "Enter" && onSelect(i.id)}>
                <div className="incident-main">
                  <div className="incident-top">
                    <code className="id">#{i.id}</code>
                    <span className="incident-title">{CATEGORY[i.diagnosis.category] || i.diagnosis.category}</span>
                    <StatusBadge status={i.status} />
                  </div>
                  <div className="incident-meta">
                    <span><Icon name="file" size={13} /> {i.run_id || "log collé"}</span>
                    <EnvTag env={i.environment} />
                    <span><Icon name={ACTION_ICON[a]} size={13} /> {ACTION[a]}</span>
                    <span><Icon name="clock" size={13} /> {timeAgo(i.created_at)}</span>
                  </div>
                </div>
                <div className="incident-side">
                  <ConfidenceBar value={i.diagnosis.confidence} threshold={threshold} />
                  {i.status === "awaiting_approval" && (
                    <div className="row gap-sm">
                      <button className="btn sm success" onClick={(e) => { e.stopPropagation(); onDecide(i, "approve"); }}>
                        <Icon name="check" size={13} /> Approuver
                      </button>
                      <button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); onDecide(i, "reject"); }}>
                        Rejeter
                      </button>
                    </div>
                  )}
                </div>
                <Icon name="chevron" className="incident-chevron" />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
