import { useState } from "react";
import { Loader2, Play } from "lucide-react";

const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950";

export default function AnalyzePanel({ runs, busy, onAnalyze }) {
  const [runId, setRunId] = useState("");
  const [env, setEnv] = useState("staging");
  const [logText, setLogText] = useState("");

  const canSubmit = !busy && (runId || logText.trim());
  const submit = () =>
    onAnalyze(logText.trim() ? { log_text: logText, environment: env } : { run_id: runId, environment: env });

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h3 className="mb-4 font-semibold">Analyser un échec CI/CD</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <select className={field} value={runId} onChange={(e) => setRunId(e.target.value)}>
          <option value="">Choisir un run d'exemple…</option>
          {runs.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <select className={field} value={env} onChange={(e) => setEnv(e.target.value)}>
          <option value="dev">Environnement : dev</option>
          <option value="staging">Environnement : staging</option>
          <option value="production">Environnement : production</option>
        </select>
      </div>
      <textarea
        className={`${field} mt-3 h-28 font-mono`}
        placeholder="…ou collez un log ici (il est prioritaire sur le run choisi)"
        value={logText}
        onChange={(e) => setLogText(e.target.value)}
      />
      <button
        onClick={submit}
        disabled={!canSubmit}
        className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
        Analyser
      </button>
    </div>
  );
}
