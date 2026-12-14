import { useEffect } from "react";
import { Icon } from "../Icons.jsx";
import { ACTION } from "../labels.js";
import { EnvTag } from "./ui.jsx";

const TOAST_ICON = { green: "check", red: "alert", amber: "shield", slate: "minus", blue: "activity" };

export function Toasts({ toasts, onDismiss }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast tone-${t.tone}`}>
          <Icon name={TOAST_ICON[t.tone] || "activity"} size={16} />
          <div className="grow"><strong>{t.title}</strong>{t.text && <p>{t.text}</p>}</div>
          <button className="icon-btn sm" onClick={() => onDismiss(t.id)} aria-label="Fermer"><Icon name="x" size={14} /></button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog({ incident, dryRun, onCancel, onConfirm }) {
  useEffect(() => {
    if (!incident) return undefined;
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [incident, onCancel]);

  if (!incident) return null;
  const action = ACTION[incident.diagnosis.recommended_action];
  return (
    <div className="modal-scrim" onClick={onCancel}>
      <div className="modal" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-icon tone-red"><Icon name="alert" size={22} /></div>
        <h3>Confirmer : {action} ?</h3>
        <p>Action à <b>risque élevé</b> sur <EnvTag env={incident.environment} /> pour l'incident <code>#{incident.id}</code>.</p>
        <p className="muted small">
          {dryRun ? "DRY_RUN actif : l'action sera seulement simulée." : "DRY_RUN désactivé : l'action sera réellement exécutée."}
        </p>
        <div className="row gap-sm end">
          <button className="btn ghost" onClick={onCancel} autoFocus>Annuler</button>
          <button className="btn danger" onClick={onConfirm}><Icon name="check" size={14} /> Confirmer</button>
        </div>
      </div>
    </div>
  );
}
