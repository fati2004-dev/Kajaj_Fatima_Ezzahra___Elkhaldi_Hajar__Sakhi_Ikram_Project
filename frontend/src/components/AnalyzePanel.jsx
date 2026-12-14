import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { Icon } from "../Icons.jsx";

const ENVS = ["dev", "staging", "production"];
const MAX_LOG = 1_000_000;

export default function AnalyzePanel({ runs, busy, onAnalyze, onError }) {
  const [mode, setMode] = useState("run");
  const [runId, setRunId] = useState("");
  const [logText, setLogText] = useState("");
  const [env, setEnv] = useState("staging");
  const [preview, setPreview] = useState(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!runId) return setPreview(null);
    let alive = true;
    setPreview({ loading: true });
    api(`/runs/${encodeURIComponent(runId)}/logs?tail=40`)
      .then((d) => alive && setPreview(d))
      .catch((e) => alive && setPreview({ error: e.message }));
    return () => { alive = false; };
  }, [runId]);

  const canSubmit = !busy && (mode === "run" ? Boolean(runId) : Boolean(logText.trim()));

  const submit = () => {
    if (!canSubmit) return;
    onAnalyze(mode === "run" ? { run_id: runId, environment: env } : { log_text: logText, environment: env });
  };

  const readFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    if (text.length > MAX_LOG) onError?.("Fichier volumineux", "Seule la fin du log (1 Mo) a été conservée.");
    setLogText(text.slice(-MAX_LOG));
    setMode("log");
  };

  return (
    <section className="panel" onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === "Enter" && submit()}>
      <header className="panel-head">
        <div>
          <h2><Icon name="zap" /> Analyser un échec</h2>
          <p className="muted">Choisissez un run CI/CD ou collez un log brut.</p>
        </div>
      </header>

      <div className="segmented">
        <button className={mode === "run" ? "active" : ""} onClick={() => setMode("run")}>
          <Icon name="list" size={14} /> Runs
        </button>
        <button className={mode === "log" ? "active" : ""} onClick={() => setMode("log")}>
          <Icon name="terminal" size={14} /> Log brut
        </button>
      </div>

      {mode === "run" ? (
        <>
          <div className="run-grid">
            {runs.length === 0 && <p className="muted small">Aucun run disponible.</p>}
            {runs.map((r) => (
              <button key={r} className={`run-chip ${runId === r ? "active" : ""}`} title={r}
                onClick={() => setRunId(r === runId ? "" : r)}>
                <Icon name="file" size={13} /> {r.replace(/^run-/, "")}
              </button>
            ))}
          </div>
          {runId && (
            <div className="terminal">
              <div className="terminal-bar">
                <span className="dots"><i /><i /><i /></span>
                <span>{runId}.log</span>
                <span className="muted">{preview?.total_lines ? `${preview.total_lines} lignes` : ""}</span>
              </div>
              <pre>{preview?.loading ? "Chargement…" : preview?.error || preview?.lines?.join("\n")}</pre>
            </div>
          )}
        </>
      ) : (
        <div className={`dropzone ${dragging ? "dragging" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]); }}>
          <textarea value={logText} spellCheck={false} onChange={(e) => setLogText(e.target.value)}
            placeholder="Collez un log CI/CD ici, ou déposez un fichier .log…" />
          <div className="dropzone-foot">
            <button className="btn ghost sm" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={14} /> Importer
            </button>
            <input ref={fileRef} type="file" accept=".log,.txt,text/plain" hidden
              onChange={(e) => { readFile(e.target.files[0]); e.target.value = ""; }} />
            <span className="muted small grow">{logText.length.toLocaleString("fr-FR")} caractères</span>
            {logText && <button className="btn ghost sm" onClick={() => setLogText("")}>Effacer</button>}
          </div>
        </div>
      )}

      <div className="field">
        <label>Environnement cible</label>
        <div className="segmented">
          {ENVS.map((e) => (
            <button key={e} className={`${env === e ? "active" : ""} ${e === "production" ? "prod" : ""}`}
              onClick={() => setEnv(e)}>{e}</button>
          ))}
        </div>
      </div>

      <button className="btn primary block" disabled={!canSubmit} onClick={submit}>
        {busy ? <span className="spinner" /> : <Icon name="play" size={14} />}
        {busy ? "Analyse en cours…" : "Lancer l'analyse"}
        <kbd>Ctrl ↵</kbd>
      </button>
    </section>
  );
}
