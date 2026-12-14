import { useEffect, useState } from "react";
import { Icon } from "../Icons.jsx";
import { ACTION, CATEGORY, RISK, TOOL } from "../labels.js";
import { ConfidenceRing, Empty, EnvTag, RiskBadge, StatusBadge } from "./ui.jsx";

export default function IncidentDrawer({ incident, threshold, paused, onClose, onDecide }) {
  const [tab, setTab] = useState("diag");

  useEffect(() => setTab("diag"), [incident?.id]);

  useEffect(() => {
    if (!incident || paused) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [incident, paused, onClose]);

  if (!incident) return null;
  const d = incident.diagnosis;
  const dec = incident.decision;
  const tabs = [
    ["diag", "Diagnostic"],
    ["evidence", `Preuves (${d.evidence.length})`],
    ["trace", `Trace (${incident.trace.length})`],
    ["result", "Résultat"],
  ];
  const mode = dec.auto_allowed ? "exécution automatique"
    : dec.requires_approval ? "validation humaine requise" : "aucune action";

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={`Incident ${incident.id}`}>
        <header className="drawer-head">
          <div>
            <div className="eyebrow">Incident <code>#{incident.id}</code></div>
            <h2>{CATEGORY[d.category] || d.category}</h2>
            <div className="row gap-sm wrap">
              <StatusBadge status={incident.status} />
              <RiskBadge risk={dec.risk} />
              <EnvTag env={incident.environment} />
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="x" /></button>
        </header>

        <div className="drawer-summary">
          <ConfidenceRing value={d.confidence} threshold={threshold} />
          <dl className="facts">
            <div><dt>Étape</dt><dd>{d.stage}</dd></div>
            <div><dt>Source</dt><dd>{incident.run_id || "log collé"}</dd></div>
            <div><dt>Action recommandée</dt><dd>{ACTION[d.recommended_action]}</dd></div>
            <div><dt>Créé le</dt><dd>{new Date(incident.created_at).toLocaleString("fr-FR")}</dd></div>
          </dl>
        </div>

        <nav className="tabs">
          {tabs.map(([k, label]) => (
            <button key={k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{label}</button>
          ))}
        </nav>

        <div className="drawer-body">
          {tab === "diag" && (
            <>
              {d.abstained && (
                <div className="callout tone-amber">
                  <Icon name="alert" size={18} />
                  <div><strong>Abstention</strong><p>Aucune signature connue : l'agent n'agit pas et escalade vers un humain.</p></div>
                </div>
              )}
              <h4>Cause probable</h4>
              <p>{d.explanation}</p>
              <h4>Correctif proposé</h4>
              <div className="fix"><Icon name="sparkles" size={16} /> <span>{d.proposed_fix}</span></div>
              {incident.llm_explanation && (
                <>
                  <h4>Explication LLM</h4>
                  <blockquote className="llm">{incident.llm_explanation}</blockquote>
                </>
              )}
              <h4>Décision de sécurité</h4>
              <div className={`callout tone-${RISK[dec.risk].tone}`}>
                <Icon name="shield" size={18} />
                <div><strong>Risque {RISK[dec.risk].label.toLowerCase()} · {mode}</strong><p>{dec.reason}</p></div>
              </div>
            </>
          )}

          {tab === "evidence" && (d.evidence.length ? (
            <div className="terminal">
              <div className="terminal-bar"><span className="dots"><i /><i /><i /></span><span>lignes correspondantes</span><span /></div>
              <pre>{d.evidence.map((line, k) => (
                <div key={k} className="ev-line"><span className="ln">{k + 1}</span>{line}</div>
              ))}</pre>
            </div>
          ) : (
            <Empty icon="search" title="Aucune preuve" text="Aucune ligne du log ne correspond à une signature connue." />
          ))}

          {tab === "trace" && (
            <ol className="timeline">
              {incident.trace.map(({ tool, ...rest }, k) => (
                <li key={k}>
                  <span className="dot" />
                  <div>
                    <div className="row gap-sm"><strong>{TOOL[tool] || tool}</strong><code className="muted small">{tool}</code></div>
                    <div className="chips">
                      {Object.entries(rest).map(([key, v]) => (
                        <span key={key} className="chip"><b>{key}</b> {String(v)}</span>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}

          {tab === "result" && (incident.action_result ? (
            <pre className="json">{JSON.stringify(incident.action_result, null, 2)}</pre>
          ) : (
            <Empty icon="clock" title="Aucune action exécutée"
              text={incident.status === "awaiting_approval" ? "En attente de validation humaine." : "Aucune action n'a été lancée pour cet incident."} />
          ))}
        </div>

        {incident.status === "awaiting_approval" && (
          <footer className="drawer-foot">
            <span className="muted small grow">En attente de votre décision : <b>{ACTION[d.recommended_action]}</b></span>
            <button className="btn ghost" onClick={() => onDecide(incident, "reject")}><Icon name="x" size={14} /> Rejeter</button>
            <button className="btn success" onClick={() => onDecide(incident, "approve")}><Icon name="check" size={14} /> Approuver</button>
          </footer>
        )}
      </aside>
    </>
  );
}
