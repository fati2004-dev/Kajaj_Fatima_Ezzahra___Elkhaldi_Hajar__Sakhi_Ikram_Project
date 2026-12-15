import { useState } from "react";
import { Check, ChevronDown, GitPullRequest, RotateCcw, Undo2, X, Ban } from "lucide-react";
import Badge from "./Badge.jsx";
import { ACTION, CATEGORY, RISK, STATUS } from "../labels.js";

const ACTION_ICON = { rerun_job: RotateCcw, open_pr: GitPullRequest, rollback: Undo2, none: Ban };

function Trace({ steps }) {
  return (
    <ol className="mt-3 space-y-2 border-l-2 border-indigo-200 pl-4 text-sm dark:border-indigo-900">
      {steps.map((s, i) => {
        const { tool, ...rest } = s;
        return (
          <li key={i}>
            <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">{tool}</span>{" "}
            <span className="text-slate-500">{JSON.stringify(rest)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function IncidentCard({ incident: i, onDecide, busy }) {
  const [open, setOpen] = useState(false);
  const status = STATUS[i.status];
  const risk = RISK[i.decision.risk];
  const Icon = ACTION_ICON[i.diagnosis.recommended_action];
  const pct = Math.round(i.diagnosis.confidence * 100);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <header className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm text-slate-400">#{i.id}</span>
        <h3 className="font-semibold">{CATEGORY[i.diagnosis.category] || i.diagnosis.category}</h3>
        <Badge tone={status.tone}>{status.label}</Badge>
        <Badge tone={risk.tone}>{risk.label}</Badge>
        <Badge>{i.environment}</Badge>
        <span className="ml-auto text-xs text-slate-400">{new Date(i.created_at).toLocaleString("fr-FR")}</span>
      </header>

      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{i.diagnosis.explanation}</p>

      <div className="mt-3 flex items-center gap-3 text-sm">
        <span className="text-slate-500">Confiance</span>
        <div className="h-2 w-40 rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-2 rounded-full ${pct >= 70 ? "bg-emerald-500" : "bg-amber-500"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="font-medium">{pct} %</span>
      </div>

      <div className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm dark:bg-indigo-950/40">
        <span className="font-medium">Correctif proposé : </span>
        {i.diagnosis.proposed_fix}
      </div>
      {i.llm_explanation && <p className="mt-3 text-sm italic text-slate-500">{i.llm_explanation}</p>}

      {i.diagnosis.evidence.length > 0 && (
        <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
          {i.diagnosis.evidence.join("\n")}
        </pre>
      )}

      <p className="mt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1 font-medium">
          <Icon size={13} /> {ACTION[i.diagnosis.recommended_action]}
        </span>{" "}
        — {i.decision.reason}
      </p>

      {i.status === "awaiting_approval" && (
        <div className="mt-4 flex gap-2">
          <button
            disabled={busy}
            onClick={() => onDecide(i.id, "approve")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Check size={15} /> Approuver
          </button>
          <button
            disabled={busy}
            onClick={() => onDecide(i.id, "reject")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-300 disabled:opacity-50 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            <X size={15} /> Rejeter
          </button>
        </div>
      )}

      {i.action_result && (
        <p className="mt-3 text-xs text-slate-500">
          Résultat : {i.action_result.simulated ? "action simulée (DRY_RUN)" : JSON.stringify(i.action_result)}
        </p>
      )}

      <button
        onClick={() => setOpen(!open)}
        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400"
      >
        <ChevronDown size={14} className={`transition ${open ? "rotate-180" : ""}`} />
        Raisonnement de l'agent
      </button>
      {open && <Trace steps={i.trace} />}
    </article>
  );
}
