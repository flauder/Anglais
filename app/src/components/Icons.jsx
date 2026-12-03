/* Icônes SVG, Orbe principal, Ondes vocales et Sceau de réussite. */

import React from "react";

export function Icon({ name }) {
  const props = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true"
  };

  switch (name) {
    case "talk":
      return (
        <svg {...props}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0" />
          <line x1="12" y1="18" x2="12" y2="21" />
        </svg>
      );
    case "review":
      return (
        <svg {...props}>
          <rect x="4" y="5" width="14" height="15" rx="2.5" />
          <path d="M8 5V3.5A1.5 1.5 0 0 1 9.5 2H19a2 2 0 0 1 2 2v12" />
        </svg>
      );
    case "course":
      return (
        <svg {...props}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <line x1="8" y1="12" x2="14" y2="12" />
        </svg>
      );
    case "progress":
      return (
        <svg {...props}>
          <polyline points="4 17 9.5 11.5 13.5 15 20 7" />
          <polyline points="15 7 20 7 20 12" />
        </svg>
      );
    case "settings":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    case "play":
      return (
        <svg width="12" height="12" viewBox="0 0 12 12" fill="#1c1306" aria-hidden="true">
          <polygon points="3,1.8 10.5,6 3,10.2" />
        </svg>
      );
    default:
      return null;
  }
}

export function Orb({ label, sub, small = false, ring = null, onClick, disabled = false, ariaLabel }) {
  const size = small ? 96 : 260;
  const r = size / 2 - (small ? 5 : 9);
  const circ = 2 * Math.PI * r;
  const pct = typeof ring === "number" ? Math.max(0, Math.min(1, ring)) : null;

  return (
    <button
      type="button"
      className={`ag-orbbtn${small ? " small" : ""}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel || label || "Démarrer"}
    >
      {!small && (
        <>
          <span className="ag-pulse" />
          <span className="ag-pulse b" />
        </>
      )}
      {pct !== null && (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth={small ? 2 : 2.5}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--gold)"
            strokeWidth={small ? 2 : 2.5}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - pct)}
            style={{ transition: "stroke-dashoffset .5s ease" }}
          />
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
      {Array.from({ length: 13 }).map((_, i) => (
        <i key={i} style={{ animationDelay: `${i * 0.07}s` }} />
      ))}
    </div>
  );
}

export function Seal() {
  return (
    <div className="ag-seal" aria-hidden="true">
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#1c1306"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </div>
  );
}
