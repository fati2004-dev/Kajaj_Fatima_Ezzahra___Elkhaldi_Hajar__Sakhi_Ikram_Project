import { Icon } from "../Icons.jsx";
import { ACTION, ENVIRONMENT, METHOD, RISK, TOOL, category, nextStep } from "../labels.js";
import { Bars, Confidence, CopyButton, StatusBadge } from "./ui.jsx";

const show = (v) => (v === true ? "oui" : v === false ? "non" : String(v));

export default function Diagnosis({ incident, threshold, onDecide, busy }) {
  const d = incident.diagnosis;
  const waiting = incident.status === "awaiting_approval";

  return (
    <article className="diagnosis">
      <header>
        <div className="diagnosis-meta">
          <StatusBadge status={incident.status} />
          <span>{incident.run_id || "Log collé"}</span>
          <span>{ENVIRONMENT[incident.environment] || incident.environment}</span>
        </div>
        <h2>{category(d.category).title}</h2>
        <p className="lead">{d.explanation}</p>
      </header>

      <section className={`next ${waiting ? "waiting" : ""}`}>
        <Icon name={ACTION[d.recommended_action].icon} size={20} />
        <div>
          <h3>Et maintenant ?</h3>
          <p>{nextStep(incident)}</p>
          {waiting && (
            <div className="actions">
              <button className="btn primary" disabled={busy} onClick={() => onDecide(incident, "approve")}>
                <Icon name="check" size={16} /> Approuver
              </button>
              <button className="btn" disabled={busy} onClick={() => onDecide(incident, "reject")}>Refuser</button>
              <span className={`risk ${incident.decision.risk}`}>{RISK[incident.decision.risk]}</span>
            </div>
          )}
        </div>
      </section>

      <div className="two">
        <section>
          <div className="section-head"><h3>Comment corriger</h3><CopyButton text={d.proposed_fix} /></div>
          <p>{d.proposed_fix}</p>
          {incident.llm_explanation && <p className="llm">{incident.llm_explanation}</p>}
        </section>
        <section>
          <h3>Confiance de l'agent</h3>
          <Confidence value={d.confidence} threshold={threshold} />
        </section>
      </div>

      {d.evidence.length > 0 && (
        <section>
          <h3>Les lignes du log qui le prouvent</h3>
          <pre className="log">{d.evidence.join("\n")}</pre>
        </section>
      )}

      <details>
        <summary><Icon name="chevron" size={16} /> Voir comment l'agent a décidé</summary>
        <div className="two">
          <section>
            <h3>Avis du modèle</h3>
            {d.alternatives?.length ? (
              <Bars rows={d.alternatives.map((a, i) => ({ label: category(a.category).label, value: a.probability, strong: i === 0 }))} />
            ) : <p className="muted">Le modèle n'a pas été consulté.</p>}
            <p className="muted">Décision finale : {d.abstained ? "abstention" : METHOD[d.method]}</p>
            {d.key_terms?.length > 0 && (
              <><h4>Mots qui ont le plus compté</h4><p className="terms">{d.key_terms.map((t) => <code key={t}>{t}</code>)}</p></>
            )}
          </section>
          <section>
            <h3>Étapes suivies</h3>
            <ol className="trace">
              {incident.trace.map(({ tool, ...rest }) => (
                <li key={tool}><b>{TOOL[tool] || tool}</b>
                  <span>{Object.entries(rest).map(([k, v]) => `${k} : ${show(v)}`).join(", ")}</span></li>
              ))}
            </ol>
          </section>
        </div>
      </details>
    </article>
  );
}
