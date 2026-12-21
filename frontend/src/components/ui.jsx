import { useState } from "react";
import { Icon } from "../Icons.jsx";
import { STATUS, pct, sureness } from "../labels.js";

export const StatusBadge = ({ status }) => {
  const s = STATUS[status] || { label: status, tone: "neutral", icon: "minus" };
  return <span className={`badge ${s.tone}`}><Icon name={s.icon} size={13} />{s.label}</span>;
};

export const Empty = ({ icon = "inbox", title, children }) => (
  <div className="empty"><Icon name={icon} size={26} /><strong>{title}</strong><p>{children}</p></div>
);

export function Confidence({ value, threshold }) {
  return (
    <div>
      <div className="confidence-text"><span>{sureness(value)}</span><b>{pct(value)}</b></div>
      <div className="meter" role="meter" aria-label="Confiance" aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}>
        <i style={{ width: `${value * 100}%` }} />
        <em style={{ left: `${threshold * 100}%` }} title={`Seuil d'action automatique : ${pct(threshold)}`} />
      </div>
      <small>Le trait marque {pct(threshold)}, le minimum pour agir sans vous.</small>
    </div>
  );
}

export function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch { /* presse-papiers refusé par le navigateur */ }
  };
  return (
    <button className="btn quiet small" onClick={copy}>
      <Icon name={done ? "check" : "copy"} size={14} /> {done ? "Copié" : "Copier"}
    </button>
  );
}

// Barres horizontales : une seule mesure, une seule couleur, valeur écrite à côté.
export function Bars({ rows, max = 1, format = (v) => pct(v) }) {
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.label} className={r.strong ? "strong" : ""} title={`${r.label} : ${format(r.value)}`}>
          <span>{r.label}</span>
          <span className="bar-track"><i style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="bar-value">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}
