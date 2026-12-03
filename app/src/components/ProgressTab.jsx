/* Onglet Progrès : niveau CECRL, radar 8 compétences, parcours des modules, activité hebdo et erreurs. */

import React, { useMemo, useState } from "react";
import { CATEGORIES, CEFR_LEVELS, SKILLS } from "../data/curriculum";
import { formatDuration, formatSpoken, lastNDays, weekdayLetter } from "../lib/dates";
import { computeSkillProgress, skillToNumber } from "../lib/srs";

function SkillRadar({ baseline, current }) {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const r = 92;
  const count = SKILLS.length;

  const pt = (idx, scale) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    return [cx + Math.cos(angle) * r * scale, cy + Math.sin(angle) * r * scale];
  };

  const poly = (vals) =>
    vals.map((v, i) => pt(i, v).map((n) => n.toFixed(1)).join(",")).join(" ");

  const baseVals = baseline ? SKILLS.map((s) => skillToNumber(baseline[s.key])) : null;
  const curVals = current ? SKILLS.map((s) => skillToNumber(current[s.key])) : null;

  return (
    <div className="ag-radar">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Radar des 8 compétences CECRL">
        {[0.25, 0.5, 0.75, 1].map((lv) => (
          <polygon
            key={lv}
            points={poly(Array(count).fill(lv))}
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth="1"
          />
        ))}
        {SKILLS.map((sk, i) => {
          const [x2, y2] = pt(i, 1);
          const [lx, ly] = pt(i, 1.24);
          return (
            <g key={sk.key}>
              <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--line)" strokeWidth="1" />
              <text
                x={lx}
                y={ly + 3}
                textAnchor="middle"
                fontSize="10"
                fill="var(--muted)"
              >
                {sk.label}
              </text>
            </g>
          );
        })}
        {baseVals && (
          <polygon
            points={poly(baseVals)}
            fill="var(--line)"
            stroke="var(--muted)"
            strokeWidth="1.4"
            strokeDasharray="4 3"
          />
        )}
        {curVals && (
          <polygon
            points={poly(curVals)}
            fill="var(--gold-soft)"
            stroke="var(--gold)"
            strokeWidth="2"
          />
        )}
      </svg>

      <div className="ag-legend">
        {baseVals && (
          <span>
            <i style={{ borderTop: "2px dashed var(--muted)" }} /> Départ
          </span>
        )}
        {curVals && (
          <span>
            <i style={{ borderTop: "2px solid var(--gold)" }} /> Actuel
          </span>
        )}
      </div>
    </div>
  );
}

export function ProgressTab({ state, today, streak, curriculum, nextMilestone, onRetest }) {
  const [showAllErrors, setShowAllErrors] = useState(false);

  const skillProg = useMemo(() => computeSkillProgress(state.profile), [state.profile]);
  const days = useMemo(() => lastNDays(7, today), [today]);
  const weekData = days.map((d) => ({
    d,
    sec: (state.profile.activeSecondsByDay || {})[d] || 0
  }));
  const maxSec = Math.max(600, ...weekData.map((w) => w.sec));

  const targetLevel = state.settings.targetLevel || "B2";
  const curIdx = Math.max(0, CEFR_LEVELS.indexOf(state.profile.level));
  const tgtIdx = Math.max(curIdx + 1, CEFR_LEVELS.indexOf(targetLevel));
  const levelPct = Math.min(100, Math.round((curIdx / tgtIdx) * 100));

  const masteredModules = curriculum.filter((m) => m.mastered).length;
  const activeErrors = state.errors.filter((e) => e.status === "active");
  const liveErrors = state.errors.filter((e) => e.status === "to_verify_live");
  const extinctErrors = state.errors.filter((e) => e.status === "extinct");

  const visibleErrors = showAllErrors ? state.errors : state.errors.slice(0, 12);

  return (
    <div>
      <h1 className="ag-title">
        Ton <em>progrès</em>
      </h1>

      <div className="ag-card" style={{ marginTop: 14 }}>
        <div className="ag-row between">
          <span className="ag-kicker gold">Trajectoire CECRL</span>
          <span className="ag-pill">Confiance : {state.profile.levelConfidence || "low"}</span>
        </div>
        <div className="ag-levelrow">
          <b>{state.profile.level}</b>
          <span>→</span>
          <b className="to">{targetLevel}</b>
        </div>
        <div className="ag-levelbar">
          <i style={{ width: `${levelPct}%` }} />
        </div>
        <div className="ag-levelends">
          <span>{masteredModules} / {curriculum.length} paliers validés</span>
          <span>{nextMilestone ? `Prochain : ${nextMilestone.title}` : "Tous les paliers validés"}</span>
        </div>

        <div className="ag-kpis">
          <div className="ag-kpi">
            <b>{state.sessions.length}</b>
            <span>Séances</span>
          </div>
          <div className="ag-kpi">
            <b>{formatSpoken(state.profile.totalSpokenMs)}</b>
            <span>Parlé</span>
          </div>
          <div className="ag-kpi">
            <b>{formatDuration(state.profile.totalActiveSec)}</b>
            <span>Actif</span>
          </div>
        </div>
      </div>

      {/* Activité 7 derniers jours */}
      <div className="ag-card">
        <div className="ag-row between">
          <span className="ag-kicker gold">7 derniers jours</span>
          <span className="ag-kicker">
            Record : {streak.best} j
          </span>
        </div>
        <div className="ag-week">
          {weekData.map((w) => (
            <div className="ag-week-col" key={w.d} title={`${w.d} : ${formatDuration(w.sec)}`}>
              <i
                className={w.d === today ? "today" : ""}
                style={{ height: `${Math.max(4, Math.round((w.sec / maxSec) * 100))}%` }}
              />
              <span>{weekdayLetter(w.d)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Radar 8 compétences */}
      <div className="ag-card">
        <div className="ag-row between" style={{ marginBottom: 10 }}>
          <span className="ag-kicker gold">Compétences CECRL</span>
          <button type="button" className="ag-btn ghost sm" onClick={onRetest}>
            {skillProg.baseline ? "Refaire le test" : "Faire le test"}
          </button>
        </div>

        {skillProg.baseline || skillProg.current ? (
          <>
            <SkillRadar
              baseline={skillProg.baseline ? skillProg.baseline.skills : null}
              current={skillProg.current}
            />
            <div style={{ marginTop: 12 }}>
              {skillProg.rows.map((r) => (
                <div className="ag-skill" key={r.key}>
                  <span className="n">{r.label}</span>
                  <span className="a">{r.from || "—"}</span>
                  <span className="b">{r.to || "—"}</span>
                  <span className={`d${r.delta > 0 ? " up" : ""}`}>
                    {r.delta > 0 ? `+${r.delta} palier${r.delta > 1 ? "s" : ""}` : r.delta < 0 ? `${r.delta}` : "stable"}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="ag-p">
            Passe le test de niveau (3 min) pour tracer ton radar de départ sur les 8 compétences.
          </p>
        )}
      </div>

      {/* Parcours modules */}
      <div className="ag-card">
        <div className="ag-kicker gold" style={{ marginBottom: 10 }}>
          Paliers du parcours
        </div>
        {curriculum.map((m) => (
          <div className="ag-item" key={m.id}>
            <div className="ag-item-main">
              <div className="ag-tag">
                {m.level} · {m.mastered ? "Validé" : m.prereqsMet ? `${m.distinctContexts} / ${m.requiredContexts} contextes` : "Verrouillé"}
              </div>
              <b>{m.title}</b>
              <div className="ag-note">{m.description}</div>
              <div className="ag-bar">
                <i style={{ width: `${m.mastered ? 100 : m.pct}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Erreurs suivies */}
      <div className="ag-card">
        <div className="ag-row between" style={{ marginBottom: 8 }}>
          <span className="ag-kicker gold">Suivi des structures</span>
          <span className="ag-kicker">
            {activeErrors.length} actives · {liveErrors.length} à vérifier · {extinctErrors.length} acquises
          </span>
        </div>

        {visibleErrors.map((e) => (
          <div className="ag-item" key={e.id}>
            <div className="ag-item-main">
              <div className="ag-tag">
                {CATEGORIES[e.category] || e.category} ·{" "}
                {e.status === "extinct" ? "Acquise" : e.status === "to_verify_live" ? "À vérifier en live" : "En révision"}
              </div>
              <div>
                <span className="wrong">{e.faultyText}</span>
                <span className="right">{e.correctText}</span>
              </div>
            </div>
          </div>
        ))}

        {state.errors.length > 12 && (
          <button
            type="button"
            className="ag-linkbtn"
            onClick={() => setShowAllErrors((v) => !v)}
          >
            {showAllErrors ? "Réduire" : `Voir les ${state.errors.length - 12} autres`}
          </button>
        )}
      </div>
    </div>
  );
}
