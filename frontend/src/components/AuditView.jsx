import { useState } from "react";
import { Icon } from "../Icons.jsx";
import { EVENT, eventText } from "../labels.js";
import { Empty } from "./ui.jsx";

export default function AuditView({ events, onOpen }) {
  const [who, setWho] = useState("all");
  const rows = events.filter((e) => who === "all" || (who === "agent") === (e.actor === "agent"));
  return (
    <div className="page">
      <header className="page-head"><h1>Journal</h1><p>Tout ce que l'agent et vous avez décidé, du plus récent au plus ancien.</p></header>
      <div className="tabs">{[["all", "Tout"], ["agent", "Agent"], ["human", "Humain"]].map(([k, l]) => (
        <button key={k} aria-pressed={who === k} onClick={() => setWho(k)}>{l}</button>))}</div>
      {rows.length ? (
        <div className="table-wrap panel"><table className="audit">
          <thead><tr><th>Date</th><th>Qui</th><th>Quoi</th><th>Détails</th><th>Incident</th></tr></thead>
          <tbody>{rows.map((e, k) => (
            <tr key={`${e.ts}-${k}`}>
              <td className="nowrap">{new Date(e.ts).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
              <td className="nowrap"><Icon name={e.actor === "agent" ? "bot" : "user"} size={15} /> {e.actor === "agent" ? "Agent" : "Humain"}</td>
              <td className="nowrap"><b>{EVENT[e.event] || e.event}</b></td><td className="muted">{eventText(e.details)}</td>
              <td><button className="link" onClick={() => onOpen(e.incident_id)}>{e.incident_id}</button></td>
            </tr>))}</tbody>
        </table></div>
      ) : <Empty icon="book" title="Journal vide">Les décisions apparaîtront ici après une première analyse.</Empty>}
    </div>
  );
}
