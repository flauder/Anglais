import React from "react";
import { SKILLS, skillValue } from "../pedagogy.js";

const N = SKILLS.length;
const W = 340;
const PAD = 46;
const H = 330;
const CX = 170;
const CY = 165;
const R = 104;

function pt(i, v) {
  const a = ((-90 + (360 * i) / N) * Math.PI) / 180;
  return [CX + R * v * Math.cos(a), CY + R * v * Math.sin(a)];
}
const poly = (vals) => vals.map((v, i) => pt(i, v).map((n) => n.toFixed(1)).join(",")).join(" ");

// Radar à huit axes : point de départ en pointillés, état actuel en or.
export default function SkillRadar({ baseline, now }) {
  const baseVals = baseline ? SKILLS.map((s) => skillValue(baseline[s.key])) : null;
  const nowVals = now ? SKILLS.map((s) => skillValue(now[s.key])) : null;
  return (
    <svg width="100%" style={{ maxWidth: W + PAD * 2 }} viewBox={`${-PAD} 0 ${W + PAD * 2} ${H}`} role="img" aria-label="Profil sur huit compétences : point de départ et état actuel">
      {[0.3, 0.45, 0.6, 0.75, 0.9].map((r) => (
        <polygon key={r} points={poly(Array(N).fill(r))} fill="none" stroke="var(--line)" />
      ))}
      {SKILLS.map((s, i) => (
        <line key={s.key} x1={CX} y1={CY} x2={pt(i, 0.9)[0]} y2={pt(i, 0.9)[1]} stroke="var(--line)" />
      ))}
      {[[0.45, "B1"], [0.6, "B1+"], [0.75, "B2"], [0.9, "C1"]].map(([v, t]) => (
        <text key={t} x={CX + 4} y={CY - R * v + 3} fontSize="8" fill="var(--faint)" fontFamily="Inter, sans-serif">
          {t}
        </text>
      ))}
      {baseVals && <polygon points={poly(baseVals)} fill="var(--panel2)" stroke="var(--faint)" strokeWidth="1.5" strokeDasharray="5 5" />}
      {nowVals && <polygon points={poly(nowVals)} fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="2.5" strokeLinejoin="round" />}
      {nowVals && nowVals.map((v, i) => <circle key={i} cx={pt(i, v)[0]} cy={pt(i, v)[1]} r="4" fill="var(--gold)" stroke="var(--bg-glow)" strokeWidth="2" />)}
      {SKILLS.map((s, i) => {
        const [x, y] = pt(i, 1.2);
        const c = Math.cos(((-90 + (360 * i) / N) * Math.PI) / 180);
        const anchor = Math.abs(c) < 0.3 ? "middle" : c > 0 ? "start" : "end";
        return (
          <text key={s.key} x={x} y={y + 4} textAnchor={anchor} fontSize="11" fill="var(--soft)" fontFamily="Inter, sans-serif">
            {s.label}
          </text>
        );
      })}
    </svg>
  );
}
