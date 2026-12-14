import { Fragment, useState } from "react";
import { Icon } from "../Icons.jsx";
import { EVENT } from "../labels.js";
import { Badge, Empty } from "./ui.jsx";

export default function AuditLog({ events, knownIds, onOpen }) {
  const [actor, setActor] = useState("all");
  const [open, setOpen] = useState(null);
  const rows = events.filter((e) => actor === "all" || (actor === "agent") === (e.actor === "agent"));

  return (
    <section className="panel">
      <header className="panel-head">
        <div>
          <h2><Icon name="book" /> Journal d'audit</h2>
          <p className="muted">Chaque décision et chaque action, horodatées (SQLite).</p>
        </div>
        <div className="segmented sm">
          {[["all", "Tout"], ["agent", "Agent"], ["human", "Humain"]].map(([k, l]) => (
            <button key={k} className={actor === k ? "active" : ""} onClick={() => setActor(k)}>{l}</button>
          ))}
        </div>
      </header>

      {rows.length === 0 ? (
        <Empty icon="book" title="Journal vide" text="Les événements apparaîtront ici." />
      ) : (
        <div className="table-wrap">
          <table className="audit">
            <thead><tr><th>Heure</th><th>Incident</th><th>Acteur</th><th>Événement</th><th /></tr></thead>
            <tbody>
              {rows.map((e, k) => {
                const key = `${e.ts}-${e.incident_id}-${e.event}-${k}`;
                const ev = EVENT[e.event] || { label: e.event, tone: "slate" };
                const hasDetails = e.details && Object.keys(e.details).length > 0;
                return (
                  <Fragment key={key}>
                    <tr className={hasDetails ? "clickable" : ""} onClick={() => hasDetails && setOpen(open === key ? null : key)}>
                      <td className="mono muted">{new Date(e.ts).toLocaleTimeString("fr-FR")}</td>
                      <td>
                        {knownIds.has(e.incident_id) ? (
                          <button className="link mono" onClick={(x) => { x.stopPropagation(); onOpen(e.incident_id); }}>#{e.incident_id}</button>
                        ) : <span className="mono muted">#{e.incident_id}</span>}
                      </td>
                      <td><span className="actor"><Icon name={e.actor === "agent" ? "bot" : "user"} size={13} />{e.actor}</span></td>
                      <td><Badge tone={ev.tone}>{ev.label}</Badge></td>
                      <td className="right">{hasDetails && <Icon name="chevron" className={`chev ${open === key ? "open" : ""}`} />}</td>
                    </tr>
                    {open === key && (
                      <tr className="details-row"><td colSpan={5}><pre className="json">{JSON.stringify(e.details, null, 2)}</pre></td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
