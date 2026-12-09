import React from "react";

const PATHS = {
  path: "M5 19c0-4 5-3 5-7s-5-3-5-7M19 5c0 4-5 3-5 7s5 3 5 7M12 4v.01M12 20v.01",
  talk: "M9 3h6a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  review: "M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5",
  course: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5",
  chat: "M21 12a8 8 0 0 1-8 8H7l-4 3 1.2-4.6A8 8 0 1 1 21 12z",
  progress: "M4 20V10M10 20V4M16 20v-8M22 20H2",
  settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
};

export function Icon({ name }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

// Orbe vocale : anneau de progression du jour, pulsation, libellé.
export function Orb({ label, sub, ring, onClick, small = false, medium = false, disabled = false, ariaLabel }) {
  const size = small ? 96 : medium ? 150 : 260;
  const r = size / 2 - 6;
  const c = 2 * Math.PI * r;
  const dash = ring == null ? 0 : Math.max(0, Math.min(1, ring)) * c;
  return (
    <button className={`ag-orbbtn${small ? " small" : ""}${medium ? " medium" : ""}`} onClick={onClick} disabled={disabled} aria-label={ariaLabel || label}>
      <span className="ag-pulse" />
      <span className="ag-pulse b" />
      {ring != null && !small && (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line-strong)" strokeWidth="3" />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${dash} ${c}`} />
        </svg>
      )}
      <span className="ag-orbcore">
        {label ? <b>{label}</b> : null}
        {sub ? <span>{sub}</span> : null}
      </span>
    </button>
  );
}

export function Waves({ on }) {
  return (
    <div className="ag-waves" data-on={on ? "1" : "0"} aria-hidden="true">
      {Array.from({ length: 21 }, (_, i) => (
        <i key={i} style={{ animationDuration: `${0.9 + (i % 5) * 0.12}s`, animationDelay: `${i * 0.07}s` }} />
      ))}
    </div>
  );
}

export function Seal() {
  return (
    <div className="ag-seal" aria-hidden="true">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1c1306" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </div>
  );
}
