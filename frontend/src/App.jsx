import { useCallback, useEffect, useState } from "react";
import { LayoutDashboard, ListChecks, Moon, ScrollText, Sun, TerminalSquare } from "lucide-react";
import { api } from "./api.js";
import Badge from "./components/Badge.jsx";
import { StatCards, CategoryBars } from "./components/StatCards.jsx";
import AnalyzePanel from "./components/AnalyzePanel.jsx";
import IncidentCard from "./components/IncidentCard.jsx";
import AuditTable from "./components/AuditTable.jsx";

const EMPTY_STATS = { total: 0, by_category: {}, auto_resolved: 0, awaiting_approval: 0, avg_confidence: 0 };
const TABS = [
  { id: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: "incidents", label: "Incidents", icon: ListChecks },
  { id: "audit", label: "Journal d'audit", icon: ScrollText },
];

function useDarkMode() {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("theme") === "dark"; } catch { return false; }
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* ignoré */ }
  }, [dark]);
  return [dark, setDark];
}

export default function App() {
  const [tab, setTab] = useState("overview");
  const [dark, setDark] = useDarkMode();
  const [health, setHealth] = useState(null);
  const [runs, setRuns] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [incidents, setIncidents] = useState([]);
  const [audit, setAudit] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [s, i, a] = await Promise.all([api.stats(), api.incidents(), api.audit()]);
      setStats(s); setIncidents(i); setAudit(a); setError("");
    } catch (e) {
      setError(`Backend injoignable : ${e.message}`);
    }
  }, []);

  useEffect(() => {
    api.health().then(setHealth).catch(() => {});
    api.runs().then(setRuns).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 5000); // rafraîchissement automatique
    return () => clearInterval(timer);
  }, [refresh]);

  const act = async (fn) => {
    setBusy(true);
    try { await fn(); setError(""); await refresh(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const pending = incidents.filter((i) => i.status === "awaiting_approval");

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-3">
          <TerminalSquare className="text-indigo-500" />
          <h1 className="text-lg font-semibold tracking-tight">Agent DevOps</h1>
          <div className="ml-auto flex items-center gap-2">
            {health && <Badge tone="blue">mode : {health.mode}</Badge>}
            {health && <Badge tone={health.dry_run ? "amber" : "red"}>{health.dry_run ? "DRY_RUN : simulation" : "ACTIONS RÉELLES"}</Badge>}
            <button
              onClick={() => setDark(!dark)}
              className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Changer de thème"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 px-6">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition ${
                tab === id
                  ? "border-indigo-500 text-indigo-600 dark:text-indigo-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <Icon size={16} /> {label}
              {id === "incidents" && pending.length > 0 && <Badge tone="amber">{pending.length}</Badge>}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {tab === "overview" && (
          <>
            <StatCards stats={stats} />
            <div className="grid gap-6 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <AnalyzePanel runs={runs} busy={busy} onAnalyze={(p) => act(() => api.analyze(p))} />
              </div>
              <div className="lg:col-span-2"><CategoryBars stats={stats} /></div>
            </div>
            {pending.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-semibold">À valider ({pending.length})</h2>
                {pending.map((i) => (
                  <IncidentCard key={i.id} incident={i} busy={busy} onDecide={(id, v) => act(() => api.decide(id, v))} />
                ))}
              </section>
            )}
          </>
        )}

        {tab === "incidents" && (
          <section className="space-y-3">
            {incidents.length === 0 && <p className="text-slate-500">Aucun incident. Lancez une analyse depuis la vue d'ensemble.</p>}
            {incidents.map((i) => (
              <IncidentCard key={i.id} incident={i} busy={busy} onDecide={(id, v) => act(() => api.decide(id, v))} />
            ))}
          </section>
        )}

        {tab === "audit" && <AuditTable events={audit} />}
      </main>
    </div>
  );
}
