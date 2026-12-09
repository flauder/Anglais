import React, { useState } from "react";
import { projectLevels, monthLabel, CUMULATIVE_HOURS, hoursAt } from "../trajectory.js";
import { levelOf } from "../ability.js";

/* Paliers jusqu'au niveau visé, avec dates selon le rythme choisi. */
export default function Trajectory({ level: levelProp, target = "B2", doneHours = 0, pace = 0, goal = 15, today, measuredOn = null, theta = null, eta = null }) {
  const level = typeof theta === "number" ? levelOf(theta) : levelProp;
  const real = Math.max(5, pace || 0);
  const options = [...new Set([real, goal, 30, 45])].sort((a, b) => a - b);
  const [rhythm, setRhythm] = useState(Math.max(real, goal));
  const realDate = projectLevels({ level, target, doneHours, minutesPerDay: real, today, theta }).steps.slice(-1)[0];
  const t = projectLevels({ level, target, doneHours, minutesPerDay: rhythm, today, theta });
  if (!t.steps.length) {
    return <p className="ag-p">Tu as atteint le niveau visé ({target}). Monte l'objectif dans Réglages pour voir la suite.</p>;
  }
  const last = t.steps[t.steps.length - 1];
  const span = CUMULATIVE_HOURS[target] - CUMULATIVE_HOURS[level];
  const donePct =
    typeof theta === "number"
      ? Math.min(100, Math.round(((hoursAt(theta) - CUMULATIVE_HOURS[level]) / Math.max(1, span)) * 100))
      : Math.min(100, Math.round((doneHours / Math.max(1, span)) * 100));
  return (
    <div>
      <p className="ag-p" style={{ marginTop: 0 }}>
        {typeof theta === "number"
          ? `D'après ton niveau mesuré, il te reste environ ${last.hours} heures de pratique jusqu'à ${target}.`
          : `De ${level} à ${target}, il faut en moyenne ${span} heures de pratique guidée. ${doneHours > 0 ? `Tu en as déjà fait ${doneHours} dans l'application${measuredOn ? " depuis ton bilan" : ""}.` : ""}`}
      </p>
      {eta && !eta.reached ? (
        <p className="ag-p" style={{ color: "var(--ok)" }}>
          Au rythme de progression réellement mesuré ces dernières semaines (+{String(eta.slope).replace(".", ",")} niveau par semaine), {target} vers {monthLabel(eta.date)}.
        </p>
      ) : null}
      <div className="ag-bar gold" style={{ marginBottom: 14 }}>
        <i style={{ width: `${Math.max(2, donePct)}%` }} />
      </div>
      <div className="ag-chipsel" style={{ marginBottom: 12 }}>
        {options.map((m) => (
          <button key={m} className="ag-chip" data-on={m === rhythm ? "1" : "0"} onClick={() => setRhythm(m)}>
            {m === real && pace ? `Ton rythme : ${m} min/j` : m === goal ? `Ton objectif : ${m} min/j` : `${m} min/j`}
          </button>
        ))}
      </div>
      <div className="ag-traj">
        <div className="row now">
          <span className="lv">{level}</span>
          <span className="tx">Aujourd'hui</span>
        </div>
        {t.steps.map((s) => (
          <div className={`row${s.level === target ? " goal" : ""}`} key={s.level}>
            <span className="lv">{s.level}</span>
            <span className="tx">
              {s.hours} h de pratique
              <i>vers {monthLabel(s.date)}</i>
            </span>
          </div>
        ))}
      </div>
      <p className="ag-note" style={{ marginTop: 10 }}>
        À {rhythm} minutes par jour, {target} vers {monthLabel(last.date)}.{pace && realDate && real !== rhythm ? ` À ton rythme réel des deux dernières semaines (${real} min/j), ce serait vers ${monthLabel(realDate.date)}.` : ""} Repères Cambridge English : environ 200 heures par niveau, en moyenne. Les réunions et séries en anglais comptent aussi et raccourcissent ce délai ; ton prochain bilan mesurera ton rythme réel.
      </p>
    </div>
  );
}
