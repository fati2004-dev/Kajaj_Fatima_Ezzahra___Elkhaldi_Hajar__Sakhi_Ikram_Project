import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { Icon } from "../Icons.jsx";
import { ENVIRONMENT, category, runHint, runName, timeAgo } from "../labels.js";
import Diagnosis from "./Diagnosis.jsx";
import { StatusBadge } from "./ui.jsx";

const MAX_LOG = 1_000_000;
const GROUPS = [
  ["github", "Derniers échecs de votre dépôt GitHub"],
  ["real", "Vrais échecs de projets publics"],
  ["simulated", "Scénarios simulés"],
];

export default function AnalyzeView({ runs, incidents, result, threshold, busy, onAnalyze, onReset, onOpen, onDecide, onNotice }) {
  const [text, setText] = useState("");
  const [run, setRun] = useState(null);
  const [preview, setPreview] = useState("");
  const [env, setEnv] = useState("staging");
  const [dragging, setDragging] = useState(false);
  const file = useRef(null);

  useEffect(() => {
    if (!run) return undefined;
    let alive = true;
    setPreview("Chargement du log…");
    api(`/runs/${encodeURIComponent(run.id)}/logs?tail=60`)
      .then((d) => alive && setPreview(d.lines.join("\n")))
      .catch((e) => alive && setPreview(e.message));
    return () => { alive = false; };
  }, [run]);

  const ready = !busy && Boolean(run || text.trim());
  const submit = () => ready && onAnalyze(run ? { run_id: run.id, environment: env } : { log_text: text, environment: env });
  const clear = () => { setRun(null); setText(""); };
  const readFile = async (f) => {
    if (!f) return;
    const content = await f.text();
    if (content.length > MAX_LOG) onNotice("Fichier volumineux", "Seule la fin du log (1 Mo) est analysée.");
    setRun(null);
    setText(content.slice(-MAX_LOG));
  };

  if (result) {
    return (
      <div className="page narrow">
        <button className="btn quiet back" autoFocus onClick={() => { clear(); onReset(); }}>
          <Icon name="back" size={16} /> Analyser un autre log
        </button>
        <Diagnosis incident={result} threshold={threshold} onDecide={onDecide} busy={busy} />
      </div>
    );
  }

  const groups = GROUPS.map(([kind, title]) => [title, runs.filter((r) => r.kind === kind)]).filter(([, list]) => list.length);

  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>Pourquoi votre pipeline a-t-il échoué ?</h1>
        <p>Donnez un log à l'agent. Il trouve la cause, explique comment corriger, et ne fait rien de risqué sans votre accord.</p>
      </header>

      <div className={`composer ${dragging ? "dragging" : ""}`}
        onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === "Enter" && submit()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]); }}>
        {run ? (
          <>
            <div className="composer-run"><Icon name="file" size={16} /><b>{runName(run)}</b>
              <button className="btn quiet small" onClick={clear}><Icon name="x" size={14} /> Retirer</button></div>
            <pre className="log preview" tabIndex={0} aria-label="Aperçu du log">{preview}</pre>
          </>
        ) : (
          <textarea value={text} spellCheck={false} aria-label="Log à analyser" onChange={(e) => setText(e.target.value)}
            placeholder={"Collez ici le log de votre pipeline, ou déposez un fichier .log\n\nExemple : ModuleNotFoundError: No module named 'pandas'"} />
        )}
        <div className="composer-foot">
          <button className="btn" onClick={() => file.current.click()}><Icon name="upload" size={16} /> Choisir un fichier</button>
          <input ref={file} type="file" accept=".log,.txt,text/plain" hidden
            onChange={(e) => { readFile(e.target.files[0]); e.target.value = ""; }} />
          <label className="env">Environnement
            <select value={env} onChange={(e) => setEnv(e.target.value)}>
              {Object.entries(ENVIRONMENT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <button className="btn primary" disabled={!ready} onClick={submit} title="Ctrl + Entrée">
            {busy ? <span className="spinner" /> : <Icon name="search" size={16} />} {busy ? "Analyse…" : "Analyser"}
          </button>
        </div>
      </div>

      {groups.length > 0 && (
        <section className="stack">
          <h2>Pas de log sous la main ? Essayez un exemple</h2>
          {groups.map(([title, list]) => (
            <div key={title} className="example-group">
              <h3>{title}</h3>
              <div className="chips">
                {list.map((r) => (
                  <button key={r.id} className="chip" aria-pressed={run?.id === r.id} onClick={() => { setText(""); setRun(r); }}>
                    {runName(r)}{runHint(r, runs) && <small>{runHint(r, runs)}</small>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {incidents.length > 0 && (
        <section className="stack">
          <h2>Dernières analyses</h2>
          <ul className="rows">
            {incidents.slice(0, 4).map((i) => (
              <li key={i.id}><button onClick={() => onOpen(i.id)}>
                <span className="row-main"><b>{category(i.diagnosis.category).label}</b><small>{i.run_id || "Log collé"}, {timeAgo(i.created_at)}</small></span>
                <StatusBadge status={i.status} />
              </button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
