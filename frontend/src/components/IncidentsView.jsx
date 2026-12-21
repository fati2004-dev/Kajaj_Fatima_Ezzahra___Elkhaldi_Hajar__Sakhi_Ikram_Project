import { useState } from "react";
import { Icon } from "../Icons.jsx";
import { category, timeAgo } from "../labels.js";
import Diagnosis from "./Diagnosis.jsx";
import { Bars, Empty, StatusBadge } from "./ui.jsx";

const FILTERS = [
  ["all", "Tous", () => true],
  ["todo", "À valider", (i) => i.status === "awaiting_approval"],
  ["auto", "Traités", (i) => ["resolved_auto", "executed"].includes(i.status)],
  ["you", "À corriger", (i) => ["no_action", "failed"].includes(i.status)],
];

export default function IncidentsView({ incidents, stats, selected, threshold, busy, onOpen, onClose, onDecide, onStart }) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  if (!incidents.length) {
    return (
      <div className="page"><header className="page-head"><h1>Incidents</h1></header>
        <Empty title="Aucun incident pour l'instant">Chaque log analysé apparaît ici avec sa cause et son statut.</Empty>
        <p className="center"><button className="btn primary" onClick={onStart}>Analyser un premier log</button></p>
      </div>
    );
  }

  const needle = query.trim().toLowerCase();
  const matches = FILTERS.find(([k]) => k === filter)[2];
  const list = incidents.filter((i) => matches(i) && (!needle ||
    `${i.id} ${i.run_id || "log collé"} ${category(i.diagnosis.category).label} ${i.environment}`.toLowerCase().includes(needle)));
  const causes = Object.entries(stats?.by_category || {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="page">
      <header className="page-head"><h1>Incidents</h1></header>
      {stats && (
        <dl className="summary">
          <div><dt>Analysés</dt><dd>{stats.total}</dd></div>
          <div className={stats.awaiting_approval ? "attention" : ""}><dt>À valider</dt><dd>{stats.awaiting_approval}</dd></div>
          <div><dt>Traités par l'agent</dt><dd>{stats.auto_resolved}</dd></div>
          <div><dt>Non reconnus</dt><dd>{stats.abstentions}</dd></div>
        </dl>
      )}
      <div className={`split ${selected ? "has-selection" : ""}`}>
        <div className="split-list">
          <label className="search"><Icon name="search" size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher" aria-label="Rechercher un incident" /></label>
          <div className="tabs">
            {FILTERS.map(([k, label, test]) => (
              <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{label} <small>{incidents.filter(test).length}</small></button>
            ))}
          </div>
          {list.length ? (
            <ul className="rows">
              {list.map((i) => (
                <li key={i.id}><button aria-current={selected?.id === i.id} onClick={() => onOpen(i.id)}>
                  <span className="row-main"><b>{category(i.diagnosis.category).label}</b>
                    <small>{i.run_id || "Log collé"}, {timeAgo(i.created_at)}</small></span>
                  <StatusBadge status={i.status} />
                </button></li>
              ))}
            </ul>
          ) : <Empty icon="search" title="Aucun résultat">Changez le filtre ou la recherche.</Empty>}
        </div>
        <div className="split-detail">
          {selected ? (
            <>
              <button className="btn quiet back" onClick={onClose}><Icon name="x" size={16} /> Fermer</button>
              <Diagnosis key={selected.id} incident={selected} threshold={threshold} onDecide={onDecide} busy={busy} />
            </>
          ) : (
            <section className="panel"><h2>Causes les plus fréquentes</h2>
              <Bars max={Math.max(1, ...causes.map((c) => c[1]))} format={(v) => v}
                rows={causes.map(([c, n]) => ({ label: category(c).label, value: n }))} />
              <p className="muted">Choisissez un incident dans la liste pour voir son diagnostic.</p></section>
          )}
        </div>
      </div>
    </div>
  );
}
