import Badge from "./Badge.jsx";

const TONE = { diagnosed: "blue", action_auto: "green", approval_requested: "amber",
  approved_and_executed: "green", rejected: "slate" };

export default function AuditTable({ events }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
          <tr>
            <th className="px-4 py-3">Date (UTC)</th>
            <th className="px-4 py-3">Incident</th>
            <th className="px-4 py-3">Acteur</th>
            <th className="px-4 py-3">Événement</th>
            <th className="px-4 py-3">Détails</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e, k) => (
            <tr key={k} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
              <td className="whitespace-nowrap px-4 py-2 text-slate-500">{e.ts.replace("T", " ").slice(0, 19)}</td>
              <td className="px-4 py-2 font-mono">{e.incident_id}</td>
              <td className="px-4 py-2">{e.actor}</td>
              <td className="px-4 py-2"><Badge tone={TONE[e.event] || "slate"}>{e.event}</Badge></td>
              <td className="max-w-xs truncate px-4 py-2 font-mono text-xs text-slate-500" title={JSON.stringify(e.details)}>
                {JSON.stringify(e.details)}
              </td>
            </tr>
          ))}
          {events.length === 0 && (
            <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">Journal vide.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
