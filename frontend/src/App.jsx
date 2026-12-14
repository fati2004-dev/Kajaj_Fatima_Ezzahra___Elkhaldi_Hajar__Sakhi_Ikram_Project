import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import { Icon } from "./Icons.jsx";
import { ACTION } from "./labels.js";
import AnalyzePanel from "./components/AnalyzePanel.jsx";
import AuditLog from "./components/AuditLog.jsx";
import IncidentDrawer from "./components/IncidentDrawer.jsx";
import IncidentList from "./components/IncidentList.jsx";
import { CategoryChart, PolicyPanel, Stats } from "./components/Insights.jsx";
import { ConfirmDialog, Toasts } from "./components/Overlays.jsx";

const POLL_MS = 5000;

const initialTheme = () =>
  localStorage.getItem("theme") ||
  (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");

const ANALYZE_TOAST = {
  resolved_auto: ["green", "Résolu automatiquement"],
  awaiting_approval: ["amber", "Validation humaine requise"],
  no_action: ["slate", "Escaladé, aucune action"],
  failed: ["red", "L'action automatique a échoué"],
};

export default function App() {
  const [health, setHealth] = useState(null);
  const [online, setOnline] = useState(true);
  const [runs, setRuns] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [audit, setAudit] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [lastSync, setLastSync] = useState(null);
  const [theme, setTheme] = useState(initialTheme);
  const [autoRefresh, setAutoRefresh] = useState(() => localStorage.getItem("autoRefresh") !== "false");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => localStorage.setItem("autoRefresh", String(autoRefresh)), [autoRefresh]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((tone, title, text) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, tone, title, text }]);
    setTimeout(() => dismiss(id), 4500);
  }, [dismiss]);

  const refresh = useCallback(async () => {
    try {
      const [h, inc, aud] = await Promise.all([api("/health"), api("/incidents"), api("/audit?limit=50")]);
      setHealth(h);
      setIncidents(inc);
      setAudit(aud);
      setOnline(true);
      setLastSync(new Date());
    } catch (e) {
      setOnline(false);
      throw e;
    }
  }, []);

  useEffect(() => {
    refresh().catch((e) => toast("red", "Backend injoignable", e.message));
  }, [refresh, toast]);

  // La liste des runs est chargée dès que l'API répond (et rechargée si elle revient en ligne).
  useEffect(() => {
    if (online && runs.length === 0) api("/runs").then(setRuns).catch(() => {});
  }, [online, runs.length]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const t = setInterval(() => !document.hidden && refresh().catch(() => {}), POLL_MS);
    return () => clearInterval(t);
  }, [autoRefresh, refresh]);

  const analyze = async (payload) => {
    setBusy(true);
    try {
      const inc = await api("/analyze", { method: "POST", body: JSON.stringify(payload) });
      await refresh();
      setSelectedId(inc.id);
      const [tone, title] = ANALYZE_TOAST[inc.status] || ["blue", "Analyse terminée"];
      toast(tone, title, `#${inc.id} · ${inc.diagnosis.category} · ${Math.round(inc.diagnosis.confidence * 100)} %`);
    } catch (e) {
      toast("red", "Analyse impossible", e.message);
    } finally {
      setBusy(false);
    }
  };

  const runDecision = async (incident, verb) => {
    try {
      const inc = await api(`/incidents/${incident.id}/${verb}`, { method: "POST" });
      await refresh();
      const action = ACTION[inc.diagnosis.recommended_action];
      if (verb === "reject") toast("slate", "Action rejetée", `#${inc.id} clôturé sans action.`);
      else if (inc.status === "failed") toast("red", "Échec de l'action", inc.action_result?.error || action);
      else toast("green", "Action exécutée", inc.action_result?.simulated ? `${action} simulé (DRY_RUN).` : `${action} lancé.`);
    } catch (e) {
      toast("red", "Décision impossible", e.message);
    }
  };

  const decide = (incident, verb) => {
    if (verb === "approve" && incident.decision.risk === "high") setConfirm(incident);
    else runDecision(incident, verb);
  };

  const closeDrawer = useCallback(() => setSelectedId(null), []);
  const cancelConfirm = useCallback(() => setConfirm(null), []);
  const selected = incidents.find((i) => i.id === selectedId) || null;
  const knownIds = useMemo(() => new Set(incidents.map((i) => i.id)), [incidents]);
  const threshold = health?.confidence_threshold ?? 0.7;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo"><Icon name="bot" size={20} /></div>
          <div>
            <h1>Agent DevOps</h1>
            <p>Surveillance et remédiation CI/CD</p>
          </div>
        </div>
        <div className="topbar-status">
          <span className={`pill ${online ? "ok" : "down"}`}><span className="pulse" />{online ? "API en ligne" : "API hors ligne"}</span>
          {health && <span className="pill">mode {health.mode}</span>}
          {health && (health.dry_run
            ? <span className="pill tone-green"><Icon name="shield" size={12} /> DRY_RUN</span>
            : <span className="pill tone-red"><Icon name="alert" size={12} /> Actions réelles</span>)}
        </div>
        <div className="topbar-actions">
          {lastSync && <span className="muted small hide-sm">Synchro {lastSync.toLocaleTimeString("fr-FR")}</span>}
          <button className={`icon-btn ${autoRefresh ? "active" : ""}`} onClick={() => setAutoRefresh((a) => !a)}
            title={autoRefresh ? "Suspendre l'actualisation auto" : "Activer l'actualisation auto (5 s)"}>
            <Icon name={autoRefresh ? "pause" : "play"} />
          </button>
          <button className="icon-btn" title="Rafraîchir"
            onClick={() => refresh().then(() => toast("blue", "Données à jour")).catch((e) => toast("red", "Rafraîchissement impossible", e.message))}>
            <Icon name="refresh" />
          </button>
          <button className="icon-btn" title="Changer de thème" onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}>
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
        </div>
      </header>

      <main className="content">
        {!online && (
          <div className="banner tone-red">
            <Icon name="alert" />
            <span>Impossible de joindre l'API. Démarrez le backend (<code>uvicorn src.main:app</code>) ou vérifiez <code>API_URL</code> dans la config Vite.</span>
          </div>
        )}
        <Stats incidents={incidents} />
        <div className="grid">
          <div className="col">
            <AnalyzePanel runs={runs} busy={busy} onAnalyze={analyze} onError={(t, m) => toast("amber", t, m)} />
            <PolicyPanel health={health} />
            <CategoryChart incidents={incidents} />
          </div>
          <div className="col">
            <IncidentList incidents={incidents} selectedId={selectedId} threshold={threshold}
              onSelect={setSelectedId} onDecide={decide} />
            <AuditLog events={audit} knownIds={knownIds} onOpen={setSelectedId} />
          </div>
        </div>
      </main>

      <IncidentDrawer incident={selected} threshold={threshold} paused={Boolean(confirm)}
        onClose={closeDrawer} onDecide={decide} />
      <ConfirmDialog incident={confirm} dryRun={health?.dry_run ?? true} onCancel={cancelConfirm}
        onConfirm={() => { const inc = confirm; setConfirm(null); runDecision(inc, "approve"); }} />
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
