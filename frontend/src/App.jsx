import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import { Icon } from "./Icons.jsx";
import AnalyzeView from "./components/AnalyzeView.jsx";
import AuditView from "./components/AuditView.jsx";
import IncidentsView from "./components/IncidentsView.jsx";
import ModelView from "./components/ModelView.jsx";
import { ConfirmDialog, Toasts } from "./components/Overlays.jsx";

const POLL_MS = 5000;
const VIEWS = [["analyser", "Analyser", "search"], ["incidents", "Incidents", "inbox"], ["modele", "Modèle", "chart"], ["journal", "Journal", "book"]];

// Adresse : #/vue ou #/incidents/<id>, pour garder les liens et le bouton Précédent.
const readRoute = () => {
  const [view, id] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { view: VIEWS.some(([v]) => v === view) ? view : "analyser", id: id || null };
};
const go = (view, id) => { window.location.hash = `/${view}${id ? `/${id}` : ""}`; };

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [health, setHealth] = useState(null);
  const [online, setOnline] = useState(true);
  const [runs, setRuns] = useState([]);
  const [card, setCard] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [stats, setStats] = useState(null);
  const [audit, setAudit] = useState([]);
  const [resultId, setResultId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") ||
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((tone, title, text) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-2), { id, tone, title, text }]);
    setTimeout(() => dismiss(id), 5000);
  }, [dismiss]);

  const refresh = useCallback(async () => {
    try {
      const [h, i, s, a] = await Promise.all([api("/health"), api("/incidents"), api("/stats"), api("/audit?limit=200")]);
      setHealth(h); setIncidents(i); setStats(s); setAudit(a); setOnline(true);
    } catch {
      setOnline(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(() => !document.hidden && refresh(), POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  // Chargés quand l'API est joignable (et de nouveau si elle revient en ligne).
  useEffect(() => {
    if (!online) return;
    api("/runs/details").then(setRuns).catch(() => setRuns([]));
    api("/model").then(setCard).catch(() => {});
  }, [online]);

  const analyze = async (payload) => {
    setBusy(true);
    try {
      const incident = await api("/analyze", { method: "POST", body: JSON.stringify(payload) });
      await refresh();
      setResultId(incident.id);
      window.scrollTo(0, 0);
    } catch (e) {
      toast("bad", "Analyse impossible", e.message);
    } finally {
      setBusy(false);
    }
  };

  const runDecision = async (incident, verb) => {
    setBusy(true);
    try {
      const updated = await api(`/incidents/${incident.id}/${verb}`, { method: "POST" });
      await refresh();
      if (updated.status === "failed") toast("bad", "L'action a échoué", updated.action_result?.error);
      else toast("good", verb === "reject" ? "Action refusée" : updated.action_result?.simulated ? "Action simulée" : "Action exécutée");
    } catch (e) {
      toast("bad", "Décision impossible", e.message);
    } finally {
      setBusy(false);
    }
  };

  const decide = (incident, verb) =>
    (verb === "approve" && incident.decision.risk === "high" ? setConfirm(incident) : runDecision(incident, verb));

  const threshold = health?.confidence_threshold ?? 0.7;
  const find = (id) => incidents.find((i) => i.id === id) || null;
  const open = (id) => (find(id) ? go("incidents", id) : toast("bad", "Incident introuvable", "Il n'est plus enregistré."));
  const waiting = stats?.awaiting_approval || 0;

  return (
    <div className="app">
      <nav className="side" aria-label="Navigation principale">
        <a className="brand" href="#/analyser"><span className="logo"><Icon name="zap" size={18} /></span>Agent DevOps</a>
        <div className="links">
          {VIEWS.map(([v, label, icon]) => (
            <a key={v} href={`#/${v}`} aria-current={route.view === v ? "page" : undefined}
              onClick={() => v === "analyser" && setResultId(null)}>
              <Icon name={icon} size={18} /><span>{label}</span>
              {v === "incidents" && waiting > 0 && <b className="count" title="Actions à valider">{waiting}</b>}
            </a>
          ))}
        </div>
        <div className="side-foot">
          {health && (
            <p className={`mode ${health.dry_run ? "" : "live"}`} title={health.dry_run ? "Mode simulation" : "Mode réel"}>
              <Icon name={health.dry_run ? "shield" : "alert"} size={16} />
              <span>{health.dry_run ? "Simulation : rien n'est modifié" : "Mode réel : les actions sont exécutées"}</span></p>
          )}
          <button className="btn quiet" aria-label="Changer de thème" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={16} /><span>{theme === "dark" ? "Thème clair" : "Thème sombre"}</span>
          </button>
        </div>
      </nav>

      <main>
        {!online && <p className="offline" role="alert"><Icon name="alert" size={18} />
          <span>Le serveur ne répond pas. Démarrez-le avec <code>uvicorn src.main:app</code> : la page se reconnectera seule.</span></p>}
        {route.view === "analyser" && (
          <AnalyzeView runs={runs} incidents={incidents} result={find(resultId)} threshold={threshold} busy={busy}
            onAnalyze={analyze} onReset={() => setResultId(null)} onOpen={open} onDecide={decide}
            onNotice={(t, m) => toast("good", t, m)} />
        )}
        {route.view === "incidents" && (
          <IncidentsView incidents={incidents} stats={stats} selected={find(route.id)} threshold={threshold} busy={busy}
            onOpen={open} onClose={() => go("incidents")} onDecide={decide} onStart={() => go("analyser")} />
        )}
        {route.view === "modele" && <ModelView card={card} threshold={threshold} />}
        {route.view === "journal" && <AuditView events={audit} onOpen={open} />}
      </main>

      <ConfirmDialog incident={confirm} dryRun={health?.dry_run ?? true} onCancel={() => setConfirm(null)}
        onConfirm={() => { const i = confirm; setConfirm(null); runDecision(i, "approve"); }} />
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
