import React from "react";
import { DOMAINS, ensureAbility, describeTheta, overallTheta, valueAgo, series, weeklySlope, measuredEta, checkDue } from "../ability.js";
import { monthLabel } from "../trajectory.js";

const fr = (x) => String(x).replace(".", ",");
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

function Spark({ pts }) {
  if (pts.length < 2) return <svg className="ag-spark" viewBox="0 0 100 34" />;
  const vs = pts.map((p) => p.v);
  const lo = Math.min(...vs) - 0.15;
  const hi = Math.max(...vs) + 0.15;
  const xs = (i) => (i / (pts.length - 1)) * 100;
  const ys = (v) => 32 - ((v - lo) / (hi - lo)) * 30;
  const d = pts.map((p, i) => `${xs(i).toFixed(1)},${ys(p.v).toFixed(1)}`).join(" ");
  return (
    <svg className="ag-spark" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={d} fill="none" stroke="var(--gold)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      <circle cx={xs(pts.length - 1)} cy={ys(vs[vs.length - 1])} r="2.2" fill="var(--gold)" />
    </svg>
  );
}

/* Niveau continu : global, par domaine, évolution sur 30 jours, rythme mesuré, causes. */
export default function LevelPanel({ state, today, onCheck }) {
  const a = ensureAbility(state.profile, today).ability;
  const o = overallTheta(a);
  const od = describeTheta(o);
  const o30 = valueAgo(a, "overall", 30, today);
  const slope = weeklySlope(a, today);
  const target = state.settings.targetLevel || "B2";
  const eta = measuredEta(a, target, today);
  const due = checkDue(a, today);
  const firstDate = Object.keys(a.history).sort()[0] || today;
  const days = dayDiff(firstDate, today);
  const log = [...a.log].reverse().slice(0, 8);

  return (
    <div>
      <div className="ag-kicker" style={{ marginTop: 18 }}>Ton niveau aujourd'hui</div>
      <div className="ag-overall" style={{ marginTop: 6 }}>
        <b>{od.level}</b>
        <span className="ag-note">{od.top ? "niveau maximal de l'échelle" : `${od.pct} % du chemin vers ${od.next}`}</span>
      </div>
      <div className="ag-bar gold" style={{ marginTop: 10 }}>
        <i style={{ width: `${od.pct}%` }} />
      </div>
      <p className="ag-note" style={{ marginTop: 8 }}>
        {o30 != null ? `${o - o30 >= 0 ? "+" : ""}${fr(Math.round((o - o30) * 100) / 100)} niveau ${days >= 30 ? "en 30 jours" : `depuis le début du suivi (${days} jours)`}. ` : "Le suivi commence : ton niveau bougera à chaque exercice. "}
        {eta && !eta.reached
          ? `Au rythme mesuré (+${fr(eta.slope)} niveau par semaine), ${target} vers ${monthLabel(eta.date)}.`
          : slope != null && slope <= 0.01
            ? "Pas de progression mesurable ces six dernières semaines : augmente la pratique orale."
            : days < 14
              ? `Encore ${14 - days} jour${14 - days > 1 ? "s" : ""} de suivi pour mesurer ton rythme de progression.`
              : ""}
      </p>

      <div className="ag-card" style={{ marginTop: 12, paddingTop: 4, paddingBottom: 4 }}>
        {DOMAINS.map((d) => {
          const t = a.domains[d.key].theta;
          const dd = describeTheta(t);
          const ago = valueAgo(a, d.key, 30, today);
          const delta = ago == null ? null : Math.round((t - ago) * 100) / 100;
          return (
            <div className="ag-lvl" key={d.key}>
              <span className="nm">
                {d.label}
                <i>{a.domains[d.key].n} mesure{a.domains[d.key].n > 1 ? "s" : ""}</i>
              </span>
              <span className="lv">{dd.level}</span>
              <div className="row">
                <div className="ag-bar gold">
                  <i style={{ width: `${dd.pct}%` }} />
                </div>
                <span className={`dl${delta > 0.01 ? " up" : delta < -0.01 ? " down" : ""}`}>{delta == null || Math.abs(delta) < 0.01 ? `${dd.pct} %` : `${delta > 0 ? "+" : ""}${fr(delta)}`}</span>
              </div>
              <div className="row">
                <Spark pts={series(a, d.key, 60, today)} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="ag-note">Chaque domaine bouge avec tes exercices, tes écoutes, tes séances orales et le point hebdo ; le bilan complet le recale. Courbes sur 60 jours.</p>

      <button className="ag-reco" style={{ marginTop: 8 }} onClick={onCheck}>
        <span className="k">Point hebdo</span>
        <span className="t">{due ? "8 questions pour mesurer ta semaine" : `Fait le ${a.lastCheck}, prochain dans ${Math.max(1, 7 - dayDiff(a.lastCheck, today))} j`}</span>
        <span className="m">{due ? "4 min" : "refaire"}</span>
      </button>

      {log.length ? (
        <>
          <div className="ag-kicker" style={{ marginTop: 18 }}>Ce qui a fait bouger ton niveau</div>
          <div className="ag-card" style={{ marginTop: 8, paddingTop: 4, paddingBottom: 4 }}>
            {log.map((e, k) => (
              <div className="ag-why" key={k}>
                <span className={`d${e.delta > 0 ? " up" : e.delta < 0 ? " down" : ""}`}>{`${e.delta > 0 ? "+" : ""}${fr(e.delta)}`}</span>
                <span className="t">
                  {DOMAINS.find((d) => d.key === e.domain).label} · {e.label}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
