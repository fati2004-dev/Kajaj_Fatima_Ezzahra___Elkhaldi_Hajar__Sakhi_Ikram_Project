import { Icon } from "../Icons.jsx";
import { RISK, STATUS } from "../labels.js";

export const Badge = ({ tone = "slate", children, icon }) => (
  <span className={`badge tone-${tone}`}>{icon && <Icon name={icon} size={12} />}{children}</span>
);

export const StatusBadge = ({ status }) => {
  const s = STATUS[status] || { label: status, tone: "slate" };
  return <Badge tone={s.tone}>{s.label}</Badge>;
};

export const RiskBadge = ({ risk }) => {
  const r = RISK[risk] || RISK.none;
  return <Badge tone={r.tone} icon="shield">Risque {r.label.toLowerCase()}</Badge>;
};

export const EnvTag = ({ env }) => <span className={`env env-${env}`}>{env}</span>;

export const Empty = ({ icon = "inbox", title, text }) => (
  <div className="empty">
    <div className="empty-icon"><Icon name={icon} size={22} /></div>
    <strong>{title}</strong>
    {text && <p>{text}</p>}
  </div>
);

export function ConfidenceBar({ value, threshold }) {
  const tone = value === 0 ? "slate" : value >= threshold ? "green" : "amber";
  return (
    <div className={`conf tone-${tone}`} title={`Confiance ${Math.round(value * 100)} % (seuil ${Math.round(threshold * 100)} %)`}>
      <div className="conf-track">
        <div className="conf-fill" style={{ width: `${value * 100}%` }} />
        <div className="conf-mark" style={{ left: `${threshold * 100}%` }} />
      </div>
      <span>{Math.round(value * 100)}%</span>
    </div>
  );
}

export function ConfidenceRing({ value, threshold, size = 96 }) {
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  const tone = value === 0 ? "slate" : value >= threshold ? "green" : "amber";
  const a = (threshold * 360 - 90) * (Math.PI / 180);
  return (
    <div className={`ring tone-${tone}`} style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={mid} cy={mid} r={r} className="ring-track" />
        <circle cx={mid} cy={mid} r={r} className="ring-value" strokeDasharray={`${c * value} ${c}`}
          transform={`rotate(-90 ${mid} ${mid})`} />
        <circle cx={mid + r * Math.cos(a)} cy={mid + r * Math.sin(a)} r="3.5" className="ring-mark">
          <title>Seuil {Math.round(threshold * 100)} %</title>
        </circle>
      </svg>
      <div className="ring-label"><strong>{Math.round(value * 100)}</strong><span>% confiance</span></div>
    </div>
  );
}
