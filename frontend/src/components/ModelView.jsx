import { category, pct } from "../labels.js";
import { Bars, Empty } from "./ui.jsx";

const NAMES = {
  rules_only: "Règles seules (avant)", naive_bayes: "Naive Bayes", logistic_regression: "Régression logistique",
  linear_svm: "SVM linéaire", agent: "Agent complet",
};
const score = (v) => v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ModelView({ card, threshold }) {
  const m = card?.metrics;
  if (!m) {
    return (
      <div className="page"><header className="page-head"><h1>Modèle</h1></header>
        <Empty icon="chart" title="Modèle non entraîné">Lancez scripts/build_dataset.py puis scripts/train_model.py. En attendant, l'agent utilise ses règles.</Empty>
      </div>
    );
  }
  const { agent, rules_only: before } = m.comparison;
  const classes = Object.entries(m.per_class).sort((a, b) => b[1].f1 - a[1].f1);
  return (
    <div className="page">
      <header className="page-head">
        <h1>Peut-on faire confiance à l'agent ?</h1>
        <p>Il a appris sur {m.samples.distinct_failures} échecs réels venant de {m.samples.repositories} projets publics,
          et il est noté sur des projets qu'il n'a jamais vus.</p>
      </header>

      <dl className="summary">
        <div><dt>Réponses justes quand il répond</dt><dd>{pct(agent.accuracy_when_answering)}</dd></div>
        <div><dt>Échecs auxquels il répond</dt><dd>{pct(agent.coverage)}</dd></div>
        <div><dt>Il répondait avant, avec les règles seules</dt><dd>{pct(before.coverage)}</dd></div>
      </dl>

      <div className="grid">
        <section className="panel">
          <h2>Bons diagnostics sur l'ensemble des échecs</h2>
          <Bars rows={["rules_only", "agent", "naive_bayes", "logistic_regression", "linear_svm"].map((k) => ({
            label: NAMES[k], value: m.comparison[k].accuracy, strong: k === "agent" }))} />
          <p className="muted">Une abstention compte ici comme une erreur. L'agent complet s'abstient quand il doute :
            il répond à moins de cas que le modèle brut, mais se trompe moins souvent.</p>
        </section>
        <section className="panel">
          <h2>Plus il est sûr, plus il a raison</h2>
          <div className="table-wrap"><table>
            <thead><tr><th>Confiance minimale</th><th>Échecs concernés</th><th>Réponses justes</th></tr></thead>
            <tbody>{m.by_threshold.filter((t) => t.threshold >= 0.5).map((t) => (
              <tr key={t.threshold} className={t.threshold === threshold ? "strong" : ""}>
                <td>{pct(t.threshold)}{t.threshold === threshold && ", seuil d'action"}</td><td>{pct(t.coverage)}</td><td>{pct(t.accuracy)}</td></tr>))}
            </tbody>
          </table></div>
        </section>
        <section className="panel wide">
          <h2>Forces et faiblesses par type d'erreur</h2>
          <div className="table-wrap"><table>
            <thead><tr><th>Type</th><th>Juste quand il l'annonce</th><th>Cas retrouvés</th><th>Score F1</th><th>Exemples</th></tr></thead>
            <tbody>{classes.map(([c, v]) => (
              <tr key={c}><td><b>{category(c).label}</b></td><td>{pct(v.precision)}</td><td>{pct(v.recall)}</td>
                <td className="cell-bar"><span className="bar-track"><i style={{ width: `${v.f1 * 100}%` }} /></span>{score(v.f1)}</td>
                <td>{v.support}</td></tr>))}
            </tbody>
          </table></div>
          <p className="muted">Accès refusé, mémoire et déploiement sont gérés uniquement par des règles : il existe trop peu de vrais logs publics pour les apprendre.</p>
        </section>
        <section className="panel wide">
          <h2>D'où viennent les données</h2>
          <ul className="sources">{m.sources.map((s) => (
            <li key={s.name}><a href={s.url} target="_blank" rel="noreferrer">{s.name}</a><span>{s.failures} échecs distincts, {s.ci}</span></li>))}</ul>
          <p className="muted">{m.algorithm}, {m.protocol}. Entraîné le {new Date(m.trained_on).toLocaleDateString("fr-FR")}.
            Les étiquettes ont été posées par une IA à la lecture des logs et restent à relire par l'équipe.</p>
        </section>
      </div>
    </div>
  );
}
