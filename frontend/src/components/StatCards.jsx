import { Activity, Bot, Gauge, ShieldAlert } from "lucide-react";
import { CATEGORY } from "../labels.js";

function Card({ icon: Icon, label, value, accent }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500 dark:text-slate-400">{label}</span>
        <Icon size={18} className={accent} />
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

export function StatCards({ stats }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card icon={Activity} label="Incidents" value={stats.total} accent="text-indigo-500" />
      <Card icon={Bot} label="Traités automatiquement" value={stats.auto_resolved} accent="text-emerald-500" />
      <Card icon={ShieldAlert} label="En attente de validation" value={stats.awaiting_approval} accent="text-amber-500" />
      <Card icon={Gauge} label="Confiance moyenne" value={`${Math.round(stats.avg_confidence * 100)} %`} accent="text-sky-500" />
    </div>
  );
}

export function CategoryBars({ stats }) {
  const entries = Object.entries(stats.by_category).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, n]) => n));
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h3 className="mb-4 font-semibold">Types d'échecs détectés</h3>
      {entries.length === 0 && <p className="text-sm text-slate-500">Aucun incident pour l'instant.</p>}
      <div className="space-y-3">
        {entries.map(([cat, n]) => (
          <div key={cat}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{CATEGORY[cat] || cat}</span>
              <span className="text-slate-500">{n}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-2 rounded-full bg-indigo-500 transition-all" style={{ width: `${(n / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
