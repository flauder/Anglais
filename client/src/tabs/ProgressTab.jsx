import React, { useMemo, useState } from "react";
import { INTERVALS, VALID_LEVELS, computeSkillView, daysSince, lastNDays } from "../pedagogy.js";
import { ALL_LESSONS as LESSONS } from "../units.js";
import { fmtMinutes, dayLabel } from "../format.js";
import { canSpeak, speak } from "../speech.js";
import SkillRadar from "../components/SkillRadar.jsx";
import { buildWeaknessProfile } from "../weakness.js";
import LevelPanel from "../components/LevelPanel.jsx";
import { METRIC_DEFS, metricStatus, averageMetric } from "../metrics.js";
import { UNITS, unitProgress } from "../units.js";

const TREND_LABEL = { mieux: "en progrès", "moins bien": "en recul", stable: "stable", nouveau: "nouveau", "récurrent": "récurrent", "à travailler": "à travailler" };

function WeaknessPanel({ state, onOpenUnit, goTab }) {
  const weak = useMemo(() => buildWeaknessProfile({ sessions: state.sessions, errors: state.errors, vocabCards: state.profile.vocabCards || [], pronunciation: state.profile.pronunciation || [] }), [state.sessions, state.errors, state.profile.vocabCards, state.profile.pronunciation]);
  const analysed = state.sessions.filter((x) => !x.analysisFailed && x.metrics).sort((a, b) => (a.date < b.date ? -1 : 1));
  const first = analysed.slice(0, 3);
  const last = analysed.slice(-3);
  return (
    <div>
      <div className="ag-kicker" style={{ marginTop: 14 }}>
        {weak.sessionsAnalysed ? `Analyse de tes ${weak.sessionsAnalysed} dernières séances` : "Ton diagnostic"}
      </div>
      <h1 className="ag-title" style={{ marginTop: 6 }}>
        Ce qui te <em>freine.</em>
      </h1>
      {!weak.items.length ? (
        <p className="ag-sub">Chaque prise de parole est analysée : structure des phrases, mots qui manquent, erreurs, débit. Fais une première séance orale et ton diagnostic apparaîtra ici.</p>
      ) : (
        <div className="ag-card" style={{ marginTop: 14, paddingTop: 4, paddingBottom: 4 }}>
          {weak.items.slice(0, 6).map((w) => {
            const unit = w.unitId ? UNITS.find((u) => u.id === w.unitId) : null;
            const tr = w.trend === "mieux" ? "mieux" : w.trend === "moins bien" ? "moins" : "";
            return (
              <div className="ag-weak" key={w.id}>
                <div className="hd">
                  <b>{w.title}</b>
                  <span className={`tr ${tr}`}>{TREND_LABEL[w.trend] || w.trend}</span>
                </div>
                <p>{w.evidence}</p>
                <p className="ad">{w.advice}</p>
                {unit ? (
                  <button className="ag-linkbtn" style={{ width: "auto", padding: "6px 0 0", textAlign: "left" }} onClick={() => onOpenUnit(unit.id)}>
                    Travailler avec l'unité « {unit.title} »
                  </button>
                ) : w.kind === "vocab" ? (
                  <button className="ag-linkbtn" style={{ width: "auto", padding: "6px 0 0", textAlign: "left" }} onClick={() => goTab("review")}>
                    Réviser ces mots
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      {last.length ? (
        <>
          <div className="ag-kicker" style={{ marginTop: 18 }}>
            Ta parole, mesurée
          </div>
          <div className="ag-metrics" style={{ marginTop: 8 }}>
            {METRIC_DEFS.map((d) => {
              const now = averageMetric(last, d.key);
              const start = analysed.length > 3 ? averageMetric(first, d.key) : null;
              return (
                <div className="ag-metric" key={d.key} data-s={metricStatus(d, now)}>
                  <span className="dot" />
                  <span className="lb">
                    {d.label}
                    <i>{start != null ? `au début : ${start}` : `repère ${d.higher ? "≥" : "≤"} ${d.target}`}</i>
                  </span>
                  <b>{now == null ? "n.d." : now}</b>
                </div>
              );
            })}
          </div>
          <p className="ag-note">Moyenne de tes trois dernières séances. Vert : niveau B2 atteint sur ce point ; or : en approche ; rouge : à travailler.</p>
        </>
      ) : null}
      {(state.profile.pronunciation || []).length || (state.profile.fluencyRuns || []).length ? (
        <div className="ag-metrics" style={{ marginTop: 12 }}>
          {(state.profile.pronunciation || []).length ? (() => {
            const pr = state.profile.pronunciation;
            const lastP = pr[pr.length - 1];
            const firstP = pr[0];
            return (
              <div className="ag-metric" data-s={lastP.score >= 80 ? "ok" : lastP.score >= 65 ? "mid" : "low"}>
                <span className="dot" />
                <span className="lb">
                  Prononciation
                  <i>{pr.length > 1 ? `au début : ${firstP.score}` : "indicatif, analyse audio"}</i>
                </span>
                <b>{lastP.score}</b>
              </div>
            );
          })() : null}
          {(state.profile.fluencyRuns || []).length ? (() => {
            const fr = state.profile.fluencyRuns[state.profile.fluencyRuns.length - 1];
            return (
              <div className="ag-metric" data-s="ok">
                <span className="dot" />
                <span className="lb">
                  Dernière fluidité 3-2-1
                  <i>débit tour 1 puis tour 3 (mots/min)</i>
                </span>
                <b>{fr.wpm[0] ?? "?"} → {fr.wpm[fr.wpm.length - 1] ?? "?"}</b>
              </div>
            );
          })() : null}
        </div>
      ) : null}
      {weak.gaps.length ? (
        <>
          <div className="ag-kicker" style={{ marginTop: 18 }}>
            Mots qui t'ont manqué
          </div>
          <div className="ag-chipsel">
            {weak.gaps.map((g) => (
              <span className="ag-chip" key={g.id} title={g.meaningFr}>
                {g.word}
              </span>
            ))}
          </div>
        </>
      ) : null}
      <div style={{ height: 26 }} />
    </div>
  );
}


const SHORT = {
  seed_want_you_to: "I want you to",
  seed_want_to: "I want to",
  seed_think_that: "I think that",
  seed_depends_on: "It depends on",
  seed_depends_whether: "depends whether",
  seed_agree: "agree with",
  seed_explain_to_me: "explain to me",
  seed_actually_currently: "actually / currently",
  seed_used_to_ing: "used to / -ing",
  seed_for_since: "for / since",
  seed_question_do: "do / does",
  seed_make_decision: "make a decision",
  seed_while_concession: "while",
};

function chipLabel(e) {
  if (SHORT[e.id]) return SHORT[e.id];
  const t = (e.correctText || e.ruleKey || "").split(/\s+/).slice(0, 4).join(" ");
  return t.length > 26 ? `${t.slice(0, 25)}…` : t;
}

function shortDate(iso) {
  try {
    return new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  } catch {
    return iso;
  }
}

// Chemin sinueux des modules : positions fixes sur une toile de 390 x 580.

function Sparkline({ values }) {
  if (values.length < 2) return null;
  const w = 342;
  const h = 70;
  const min = Math.min(...values) - 0.3;
  const max = Math.max(...values) + 0.3;
  const pts = values.map((v, i) => [8 + (i * (w - 16)) / (values.length - 1), h - 10 - ((v - min) / (max - min)) * (h - 22)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={`${d} L${last[0]} ${h} L${pts[0][0]} ${h} Z`} fill="var(--gold-soft)" />
      <path d={d} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[0][0]} cy={pts[0][1]} r="4.5" fill="var(--bg-glow)" stroke="var(--faint)" strokeWidth="2" />
      <circle cx={last[0]} cy={last[1]} r="5.5" fill="var(--gold)" stroke="var(--bg-glow)" strokeWidth="2" />
    </svg>
  );
}

export default function ProgressTab({ state, today, streak, curriculum, nextMilestone, onRetest, onOpenUnit, goTab, onRecap, onCheck }) {
  const profile = state.profile;
  const target = state.settings.targetLevel || "B2";
  const [showAll, setShowAll] = useState(false);

  const view = useMemo(() => computeSkillView(profile), [profile]);
  const unitsDone = UNITS.filter((u) => unitProgress(u, { courseProgress: profile.courseProgress || {}, sessions: state.sessions, learning: profile.learning || {} }).validated).length;
  const week = useMemo(() => {
    const days = lastNDays(7, today);
    const secs = days.map((d) => (profile.activeSecondsByDay || {})[d] || 0);
    const max = Math.max(60, ...secs);
    return days.map((d, i) => ({ d, sec: secs[i], h: Math.round((secs[i] / max) * 100) }));
  }, [profile.activeSecondsByDay, today]);
  const weekTotal = week.reduce((a, b) => a + b.sec, 0);

  const lvlIdx = VALID_LEVELS.indexOf(profile.level);
  const tgtIdx = Math.max(1, VALID_LEVELS.indexOf(target));
  const levelPct = Math.max(4, Math.min(100, Math.round((lvlIdx / tgtIdx) * 100)));
  const steps = Math.max(0, tgtIdx - lvlIdx);

  const errors = state.errors;
  const proven = errors.filter((e) => e.status === "extinct").length;
  const chips = useMemo(() => {
    const rank = (e) => (e.status === "extinct" ? 0 : e.status === "to_verify_live" || (e.successfulReviews || 0) > 0 ? 1 : 2);
    return [...errors].sort((a, b) => rank(a) - rank(b)).map((e) => ({ id: e.id, label: chipLabel(e), tone: rank(e) === 0 ? "ok" : rank(e) === 1 ? "mid" : "off" }));
  }, [errors]);
  const inProgress = chips.filter((c) => c.tone === "mid").length;
  const toDiscover = chips.filter((c) => c.tone === "off").length;
  const shownChips = showAll ? chips : chips.slice(0, 18);

  const history = useMemo(() => {
    const list = (profile.skillHistory || []).slice(-12);
    return list.map((h) => Object.values(h.skills).reduce((a, lvl) => a + VALID_LEVELS.indexOf(lvl), 0) / Object.values(h.skills).length);
  }, [profile.skillHistory]);

  const top = view.rows.filter((r) => r.delta > 0).sort((a, b) => b.delta - a.delta)[0];
  const weak = [...view.rows].filter((r) => r.to).sort((a, b) => VALID_LEVELS.indexOf(a.to) - VALID_LEVELS.indexOf(b.to))[0];

  const lessonsDone = LESSONS.filter((l) => (profile.courseProgress || {})[l.id]?.bestPct >= 80).length;
  const listening = profile.listening || { attempts: 0, scoreSum: 0 };
  const listenAvg = listening.attempts ? Math.round((listening.scoreSum / listening.attempts) * 100) : null;
  const testAge = profile.baseline ? daysSince((profile.skillHistory || []).filter((h) => h.kind === "test").slice(-1)[0]?.date || profile.baseline.date, today) : null;

  return (
    <div>
      <button className="ag-reco" style={{ marginTop: 14 }} onClick={onRecap}>
        <span className="k">Bilan</span>
        <span className="t">Ton bilan du jour et ta trajectoire</span>
        <span className="m">ouvrir</span>
      </button>
      <LevelPanel state={state} today={today} onCheck={onCheck} />
      <div style={{ height: 10 }} />
      <WeaknessPanel state={state} onOpenUnit={onOpenUnit} goTab={goTab} />
      <div className="ag-kicker" style={{ marginTop: 14 }}>
        Palier validé
      </div>
      <p className="ag-note" style={{ margin: "4px 0 0" }}>Plus prudent que le niveau du jour : il ne monte d'un cran que lorsque plusieurs séances concordantes le confirment.</p>
      <div className="ag-levelrow">
        <b>{profile.level}</b>
        <span>vers</span>
        <b className="to">{target}</b>
      </div>
      <div className="ag-levelbar">
        <i style={{ width: `${levelPct}%` }} />
      </div>
      <div className="ag-levelends">
        <span>{profile.level}</span>
        <span>{steps > 0 ? `${steps} palier${steps > 1 ? "s" : ""} restant${steps > 1 ? "s" : ""}` : "niveau visé atteint"}</span>
        <span>{target}</span>
      </div>

      <div style={{ height: 22 }} />

      {!view.baseline ? (
        <div className="ag-card ag-center">
          <div className="ag-h">Pas encore de bilan</div>
          <p className="ag-p">Le bilan (18 minutes : grammaire, vocabulaire, écoute et oral) mesure huit compétences avec une marge d'erreur et sert de base pour voir ta progression ensuite.</p>
          <button className="ag-btn" onClick={onRetest}>
            Faire le bilan de niveau
          </button>
        </div>
      ) : (
        <>
          <div className="ag-kicker">Ton évolution depuis le bilan du {shortDate(view.baseline.date)}</div>
          <div className="ag-title">
            {!view.hasEvolution ? (
              <>
                Point de départ <em>posé.</em>
              </>
            ) : top ? (
              <>
                {top.label} <em>monte.</em>
              </>
            ) : (
              <>
                Pas encore de <em>progrès mesuré.</em>
              </>
            )}
          </div>
          <p className="ag-sub">
            {!view.hasEvolution
              ? "Fais quelques séances : le radar se mettra à jour avec ce que tu dis réellement."
              : weak
                ? `${weak.label} reste ton point le plus faible : c'est le prochain axe de travail.`
                : ""}
          </p>
          <div className="ag-card ag-radar" style={{ marginTop: 16, padding: "14px 8px 12px" }}>
            <SkillRadar baseline={view.baseline.skills} now={view.now} />
            <div className="ag-legend">
              <span>
                <i style={{ borderTop: "2px dashed var(--faint)" }} />
                Bilan du {shortDate(view.baseline.date)}
              </span>
              <span>
                <i style={{ height: 3, borderRadius: 2, background: "var(--gold)" }} />
                Aujourd'hui
              </span>
            </div>
          </div>
          <div className="ag-card" style={{ padding: "6px 18px" }}>
            {view.rows.map((r) => (
              <div className="ag-skill" key={r.key}>
                <span className="n">{r.label}</span>
                <span className="a">{r.from}</span>
                <span className="a">&#8594;</span>
                <span className="b">{r.to}</span>
                <span className={`d${r.delta > 0 ? " up" : ""}`}>{r.delta > 0 ? `+${r.delta} palier${r.delta > 1 ? "s" : ""}` : r.delta < 0 ? "en recul" : "stable"}</span>
              </div>
            ))}
          </div>
          {history.length >= 2 && (
            <div className="ag-card">
              <div className="ag-kicker">Moyenne des huit compétences</div>
              <Sparkline values={history} />
            </div>
          )}
          <div className="ag-card ag-row" style={{ flexWrap: "nowrap" }}>
            <span className="ag-note ink" style={{ flex: 1 }}>
              {testAge != null && testAge >= 28 ? `Dernier bilan il y a ${testAge} jours. Un nouveau bilan confirme ta progression.` : "Refais le bilan toutes les quatre à six semaines pour confirmer ta progression."}
            </span>
            <button className="ag-btn sm" onClick={onRetest}>
              Refaire le bilan
            </button>
          </div>
        </>
      )}

      <div style={{ height: 10 }} />
      <button className="ag-reco" onClick={() => goTab("path")}>
        <span className="k">Parcours</span>
        <span className="t">
          {unitsDone} unité{unitsDone > 1 ? "s" : ""} validée{unitsDone > 1 ? "s" : ""} sur {UNITS.length}
        </span>
        <span className="m">voir</span>
      </button>
      <div style={{ height: 18 }} />

      <div className="ag-kicker" style={{ marginTop: 8 }}>
        Tes structures
      </div>
      <div className="ag-title">
        {proven} structure{proven > 1 ? "s" : ""} <em>prouvée{proven > 1 ? "s" : ""}</em> à l'oral.
      </div>
      <p className="ag-sub">
        {proven} prouvée{proven > 1 ? "s" : ""} · {inProgress} en cours · {toDiscover} à découvrir
      </p>
      <div className="ag-wrapchips" style={{ marginTop: 14 }}>
        {shownChips.map((c) => (
          <span key={c.id} className={`ag-chip2 ${c.tone}`}>
            {c.label}
          </span>
        ))}
      </div>
      {chips.length > 18 && (
        <button className="ag-linkbtn" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Réduire" : `Voir les ${chips.length - 18} autres`}
        </button>
      )}

      <div style={{ height: 20 }} />
      <div className="ag-card">
        <div className="ag-row between" style={{ alignItems: "baseline" }}>
          <span className="ag-kicker">Cette semaine</span>
          <span style={{ fontFamily: "var(--serif)", fontSize: 28 }}>{fmtMinutes(weekTotal)}</span>
        </div>
        <div className="ag-week" aria-label="Minutes passées sur les 7 derniers jours">
          {week.map((w) => (
            <div className="ag-week-col" key={w.d} title={`${w.d} : ${fmtMinutes(w.sec)}`}>
              <i className={w.d === today ? "today" : ""} style={{ height: `${Math.max(4, w.h)}%` }} />
              <span>{dayLabel(w.d)}</span>
            </div>
          ))}
        </div>
        <div className="ag-kpis">
          <div className="ag-kpi">
            <b>{streak.current} j</b>
            <span>série · record {streak.best}</span>
          </div>
          <div className="ag-kpi">
            <b>{fmtMinutes(profile.totalActiveSec || 0)}</b>
            <span>total dans l'app</span>
          </div>
          <div className="ag-kpi">
            <b>
              {lessonsDone}/{LESSONS.length}
            </b>
            <span>leçons à 80 %+</span>
          </div>
        </div>
        {listenAvg != null && (
          <p className="ag-tag" style={{ marginTop: 10 }}>
            Écoute : {listenAvg} % sur {listening.attempts} dictée{listening.attempts > 1 ? "s" : ""}
          </p>
        )}
      </div>

      {(profile.vocabCards || []).length > 0 && (
        <div className="ag-card">
          <div className="ag-h">Vocabulaire ({profile.vocabCards.length})</div>
          {profile.vocabCards
            .slice(-6)
            .reverse()
            .map((v) => (
              <div className="ag-item" key={v.id}>
                <div className="ag-item-main">
                  <b className="right">{v.word}</b> <span className="ag-note">· {v.meaningFr}</span>
                  <div className="ag-tag">
                    {v.status === "extinct" ? "Prouvé à l'oral" : v.status === "to_verify_live" ? "À réemployer en session" : `Révision ${v.successfulReviews || 0}/${INTERVALS.length}`}
                  </div>
                </div>
                {canSpeak() && (
                  <button className="ag-btn ghost sm" onClick={() => speak(v.word, { voiceURI: state.settings.voiceURI, rate: state.settings.speechRate })}>
                    Écouter
                  </button>
                )}
              </div>
            ))}
        </div>
      )}
      <p className="ag-note" style={{ marginTop: 6 }}>
        Niveau et compétences estimés sur la transcription de ta voix : indicatif, jamais un test officiel. La prononciation n'est pas mesurée.
      </p>
    </div>
  );
}
