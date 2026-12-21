import { useEffect, useRef } from "react";
import { Icon } from "../Icons.jsx";
import { ACTION, ENVIRONMENT } from "../labels.js";

export function Toasts({ toasts, onDismiss }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          <Icon name={t.tone === "bad" ? "alert" : "check"} size={18} />
          <div><strong>{t.title}</strong>{t.text && <p>{t.text}</p>}</div>
          <button className="btn quiet small" onClick={() => onDismiss(t.id)} aria-label="Fermer"><Icon name="x" size={14} /></button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog({ incident, dryRun, onCancel, onConfirm }) {
  const ref = useRef(null);
  useEffect(() => {
    if (incident && !ref.current.open) ref.current.showModal();
    if (!incident && ref.current.open) ref.current.close();
  }, [incident]);
  return (
    <dialog ref={ref} aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      {incident && (
        <>
          <h2 id="confirm-title">{ACTION[incident.diagnosis.recommended_action].label} ?</h2>
          <p>Cette action touche l'environnement <b>{ENVIRONMENT[incident.environment] || incident.environment}</b> et présente un risque élevé.</p>
          <p className="muted">{dryRun ? "Mode simulation : rien ne sera réellement modifié." : "Mode réel : l'action sera exécutée immédiatement."}</p>
          <div className="actions end">
            <button className="btn" onClick={onCancel}>Annuler</button>
            <button className="btn danger" onClick={onConfirm}>Confirmer</button>
          </div>
        </>
      )}
    </dialog>
  );
}
