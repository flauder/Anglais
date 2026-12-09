import React, { useMemo, useState } from "react";
import { buildDayRecap, recapToText } from "../trajectory.js";
import { UNITS } from "../units.js";
import Trajectory from "../components/Trajectory.jsx";

const TREND = { mieux: "en progrès", "moins bien": "en recul", stable: "stable", nouveau: "nouveau", "récurrent": "récurrent", "à travailler": "à travailler" };

function frDate(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

/* Bilan du jour : fait, progrès, à améliorer avec délais, trajectoire, demain. */
export default function DayRecap({ state, today, onClose, onOpenUnit, onAction }) {
  const r = useMemo(() => buildDayRecap(state, today), [state, today]);
  const [copied, setCopied] = useState(false);
  const t = r.trajectory;

  async function copy() {
    try {
      await navigator.clipboard.writeText(recapToText(r));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="ag-debrief">
      <div className="ag-row between" style={{ marginTop: 14 }}>
        <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={onClose}>
          Retour
        </button>
        <span className="ag-kicker">Bilan du jour</span>
      </div>
      <h1 className="ag-title" style={{ marginTop: 14 }}>
        {frDate(today).replace(/^./, (c) => c.toUpperCase())}, <em>{r.active ? "ta journée." : "pas encore commencée."}</em>
      </h1>

      <div className="ag-stats" style={{ marginTop: 16 }}>
        <div className="ag-stat">
          <b>{r.minutes} min</b>
          <span>Travail</span>
        </div>
        <div className="ag-stat">
          <b>{r.words}</b>
          <span>Mots dits</span>
        </div>
        <div className="ag-stat">
          <b>{r.gapsToday.length}</b>
          <span>Mots repérés</span>
        </div>
      </div>

      {r.active ? (
        <section className="ag-sec">
          <h2>Ce que tu as fait</h2>
          {r.done.length ? (
            r.done.map((d, i) => (
              <p className="ag-line" key={i}>
                {d.charAt(0).toUpperCase() + d.slice(1)}.
              </p>
            ))
          ) : (
            <p className="ag-line">Du temps passé dans l'application, sans exercice terminé.</p>
          )}
        </section>
      ) : null}

      {r.gains.length || r.strengths.length || r.fixed.length ? (
        <section className="ag-sec">
          <h2>Ce qui progresse</h2>
          {r.gains.map((g, i) => (
            <p className="ag-line up" key={`g${i}`}>
              {g}
            </p>
          ))}
          {r.fixed.length ? <p className="ag-line up">Défaut de structure absent aujourd'hui alors qu'il était relevé avant : signe que la correction s'installe.</p> : null}
          {r.strengths.map((s, i) => (
            <p className="ag-line" key={`s${i}`}>
              {s}
            </p>
          ))}
        </section>
      ) : null}

      <section className="ag-sec">
        <h2>Ce que tu dois améliorer</h2>
        {!r.groups.length ? (
          <p className="ag-p">Fais une séance orale : chaque prise de parole est analysée et tes points à travailler apparaîtront ici, classés par domaine.</p>
        ) : (
          <>
            <p className="ag-note" style={{ marginBottom: 10 }}>
              Ces points se travaillent en parallèle. Délais estimés {r.sessionsPerWeek >= 1 ? `à ton rythme actuel de ${String(r.sessionsPerWeek).replace(".", ",")} séance${r.sessionsPerWeek >= 2 ? "s" : ""} par semaine` : "à raison d'une séance par semaine (ton rythme des deux dernières semaines)"}, révisions quotidiennes comprises. Plus de séances, délais plus courts.
            </p>
            {r.groups.map((g) => (
              <div className="ag-axis" key={g.id}>
                <div className="ag-kicker gold">{g.title}</div>
                {g.items.map((w) => {
                  const unit = w.unitId ? UNITS.find((u) => u.id === w.unitId) : null;
                  return (
                    <div className="ag-weak" key={w.id}>
                      <div className="hd">
                        <b>{w.title}</b>
                        <span className="wk">≈ {w.weeks} sem.</span>
                      </div>
                      <p>
                        {w.evidence} <span className="trn">{TREND[w.trend] || w.trend}.</span>
                      </p>
                      <p className="ad">{w.advice}</p>
                      {unit ? (
                        <button className="ag-linkbtn" style={{ width: "auto", padding: "6px 0 0", textAlign: "left" }} onClick={() => onOpenUnit(unit.id)}>
                          Unité « {unit.title} »
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </>
        )}
      </section>

      <section className="ag-sec">
        <h2>Ta trajectoire vers {t.target}</h2>
        {!t.measured ? <p className="ag-note" style={{ marginBottom: 8 }}>Niveau estimé sans bilan complet ({t.level}) : fais le bilan de niveau pour une trajectoire fiable.</p> : null}
        <Trajectory level={t.level} theta={t.theta} eta={t.eta} target={t.target} pace={t.pace} goal={state.settings.dailyGoalMin || 15} today={today} measuredOn={t.measuredOn} />
      </section>

      <section className="ag-sec">
        <h2>Demain</h2>
        {r.plan.map((p, i) => (
          <button className="ag-pri ag-pribtn" key={p.id} onClick={() => onAction(p.id)}>
            <span className="n">{i + 1}</span>
            <div>
              <p className="how" style={{ fontStyle: "normal" }}>{p.text}</p>
            </div>
          </button>
        ))}
      </section>

      <div className="ag-closing">{r.closing}</div>

      <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 16 }}>
        <button className="ag-btn ghost" onClick={copy}>
          {copied ? "Bilan copié" : "Copier le bilan"}
        </button>
        <button className="ag-btn" onClick={onClose}>
          Terminer
        </button>
      </div>
    </div>
  );
}
