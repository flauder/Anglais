import React, { useState, useEffect, useMemo } from "react";
import { markActivity, updateCourseProgress, buildWordCard, wordCardId, normText } from "../pedagogy.js";
import { STAGES, UNITS, ALL_LESSONS, lessonById, buildPath, unitProgress, nextUnitAction, markDay, bumpDay } from "../units.js";
import { canSpeak, speak, cancelSpeech } from "../speech.js";
import { buildWeaknessProfile, unitBoost, unitReason } from "../weakness.js";
import { applyItems, describeTheta, ensureAbility, overallTheta } from "../ability.js";
import { describeUnitDiagnosticFit, computeOnboardingStatus } from "../adaptiveCourse.js";
import AdaptiveLesson from "../components/AdaptiveLesson.jsx";
import ReviewTab from "./ReviewTab.jsx";

export default function ParcoursTab({
  state,
  persist,
  today,
  dueCount = 0,
  openReview = false,
  clearOpenReview,
  request,
  clearRequest,
  onLaunch,
}) {
  const [unitId, setUnitId] = useState(null);
  const [sub, setSub] = useState(null); // { type: "lesson", id } | { type: "vocab" } | { type: "review" }
  const progress = state.profile.courseProgress || {};
  const learning = state.profile.learning || { vocabAdded: {}, dayLog: {} };
  const diag = state.profile.diag || { history: [] };
  const lastDiag = diag.history[diag.history.length - 1] || null;
  const onboarding = useMemo(() => computeOnboardingStatus(state, today), [state, today]);
  const ab = useMemo(() => ensureAbility(state.profile, today).ability, [state.profile, today]);
  const overall = useMemo(() => describeTheta(overallTheta(ab)), [ab]);

  const weak = useMemo(
    () =>
      buildWeaknessProfile({
        sessions: state.sessions,
        errors: state.errors,
        vocabCards: state.profile.vocabCards || [],
        pronunciation: state.profile.pronunciation || [],
      }),
    [state.sessions, state.errors, state.profile.vocabCards, state.profile.pronunciation]
  );

  const path = useMemo(
    () =>
      buildPath({
        courseProgress: progress,
        sessions: state.sessions,
        learning,
        measuredLevel: lastDiag ? lastDiag.level : onboarding.rigorous ? overall.level : null,
        weakTopics: lastDiag ? lastDiag.weakTopics || {} : {},
        boost: unitBoost(weak),
      }),
    [progress, state.sessions, learning, lastDiag, onboarding.rigorous, overall.level, weak]
  );

  useEffect(() => {
    if (openReview) {
      setUnitId(null);
      setSub({ type: "review" });
      if (clearOpenReview) clearOpenReview();
    }
  }, [openReview]);

  useEffect(() => {
    if (!request) return;
    setUnitId(request.unitId || null);
    if (request.action && request.action.type === "lesson") setSub({ type: "lesson", id: request.action.lessonId });
    else if (request.action && request.action.type === "vocab") setSub({ type: "vocab" });
    else setSub(null);
    clearRequest();
  }, [request]);

  useEffect(() => () => cancelSpeech(), []);

  const unit = UNITS.find((u) => u.id === unitId) || null;
  const validatedCount = path.rows.filter((r) => r.p.validated).length;

  function finishAdaptiveCourse(lessonId, pct, targetInfo) {
    const lesson = lessonById(lessonId);
    const bIdx = targetInfo ? targetInfo.targetIdx : 2;
    const domain = targetInfo ? targetInfo.domain : "grammar";
    const right = Math.round((pct / 100) * 6);
    const items = Array.from({ length: 6 }, (_, k) => ({ b: bIdx, correct: k < right, guess: 0.25 }));

    persist((prev) => ({
      ...prev,
      profile: applyItems(
        bumpDay(
          markDay(
            {
              ...markActivity(prev.profile, today),
              courseProgress: updateCourseProgress(prev.profile.courseProgress, lessonId, pct, today),
            },
            "learn",
            today
          ),
          today,
          { lessons: 1, lessonsPassed: pct >= 80 ? 1 : 0 }
        ),
        domain,
        items,
        `Cours adaptatif (${targetInfo ? targetInfo.targetLevel : lesson.level}) « ${lesson.title} » : ${pct} %`,
        today
      ),
    }));
  }

  function saveGapWord(gap) {
    if (!gap || !gap.word) return;
    persist((prev) => {
      const cards = prev.profile.vocabCards || [];
      if (cards.some((c) => c.id === wordCardId(gap.word) || normText(c.word) === normText(gap.word))) return prev;
      const nextCard = {
        ...buildWordCard({ word: gap.word, meaningFr: gap.meaningFr, exampleEn: gap.exampleEn, domain: "professional" }, today),
        gap: true,
        context: "Repéré pendant un cours adaptatif",
      };
      return {
        ...prev,
        profile: { ...prev.profile, vocabCards: [...cards, nextCard].slice(-300) },
      };
    });
  }

  function addVocab(u) {
    persist((prev) => {
      const cards = prev.profile.vocabCards || [];
      const add = u.vocab
        .filter((w) => !cards.some((c) => c.id === wordCardId(w.word) || normText(c.word) === normText(w.word)))
        .map((w) => ({ ...buildWordCard(w, today), context: `Unité : ${u.title}` }));
      const profile = {
        ...markActivity(prev.profile, today),
        vocabCards: [...cards, ...add].slice(-300),
        learning: {
          ...(prev.profile.learning || { dayLog: {} }),
          vocabAdded: { ...((prev.profile.learning || {}).vocabAdded || {}), [u.id]: today },
        },
      };
      return { ...prev, profile: markDay(profile, "learn", today) };
    });
  }

  function runUnitAction(u, act) {
    if (!act || act.type === "done") return;
    if (act.type === "lesson") setSub({ type: "lesson", id: act.lessonId });
    else if (act.type === "vocab") setSub({ type: "vocab" });
    else if (act.type === "mission") onLaunch({ type: "mission", unitId: u.id });
  }

  function back() {
    cancelSpeech();
    if (sub) setSub(null);
    else setUnitId(null);
  }

  /* ---------------------------- Révisions d'apprentissage ---------------------------- */
  if (sub && sub.type === "review") {
    return (
      <div>
        <div className="ag-row between" style={{ marginTop: 10, marginBottom: 10 }}>
          <button className="ag-btn ghost sm" onClick={back}>
            Retour aux cours
          </button>
          <span className="ag-kicker">Ancrage &amp; mémorisation</span>
        </div>
        <ReviewTab state={state} persist={persist} today={today} />
      </div>
    );
  }

  /* ---------------------------- Cours interactif ---------------------------- */
  if (sub && sub.type === "lesson") {
    const lesson = lessonById(sub.id);
    // Calcule l'étape qui suivra immédiatement la validation de ce cours
    let nextAfterLesson = null;
    if (unit) {
      const simulatedProgress = unitProgress(unit, {
        courseProgress: { ...progress, [lesson.id]: { bestPct: 90, lastPct: 90, attempts: 1 } },
        sessions: state.sessions,
        learning,
      });
      const nxt = nextUnitAction(unit, simulatedProgress);
      if (nxt && nxt.type !== "done") nextAfterLesson = nxt;
    }

    const weakSummary = weak.top.length ? weak.top.slice(0, 3).map((w) => w.title).join(", ") : "";

    return (
      <AdaptiveLesson
        key={lesson.id}
        lesson={lesson}
        unit={unit}
        state={state}
        today={today}
        weakSummary={weakSummary}
        nextAfterLesson={nextAfterLesson}
        onComplete={(pct, targetInfo) => finishAdaptiveCourse(lesson.id, pct, targetInfo)}
        onGapWord={saveGapWord}
        onContinueNext={() => {
          if (unit && nextAfterLesson) runUnitAction(unit, nextAfterLesson);
          else back();
        }}
        onBack={back}
      />
    );
  }

  /* --------------------------- Vocabulaire en contexte ------------------------- */
  if (sub && sub.type === "vocab" && unit) {
    const added = Boolean(learning.vocabAdded && learning.vocabAdded[unit.id]);
    const p = unitProgress(unit, { courseProgress: progress, sessions: state.sessions, learning });
    return (
      <div>
        <button className="ag-btn ghost sm" onClick={back}>
          Unité : {unit.title}
        </button>
        <div className="ag-kicker gold" style={{ marginTop: 14 }}>
          Étape vocabulaire · {unit.title}
        </div>
        <h2 className="ag-h" style={{ marginTop: 4 }}>
          Six expressions à activer
        </h2>
        <p className="ag-note" style={{ marginBottom: 12 }}>
          Écoute chaque expression en contexte, puis ajoute-les en un clic : tu devras les réemployer dans la mission orale juste après.
        </p>
        {unit.vocab.map((w) => (
          <div className="ag-flash" key={w.word}>
            <div className="ag-row between">
              <b>{w.word}</b>
              {canSpeak() && (
                <button
                  className="ag-btn ghost sm"
                  onClick={() => speak(w.exampleEn, { voiceURI: state.settings.voiceURI, rate: state.settings.speechRate })}
                >
                  Écouter
                </button>
              )}
            </div>
            <p>{w.meaningFr}</p>
            <p className="ag-note ink" style={{ marginTop: 4 }}>{w.exampleEn}</p>
          </div>
        ))}
        <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 14 }}>
          {!added ? (
            <button className="ag-btn wide" onClick={() => addVocab(unit)}>
              Ajouter ces 6 expressions à mes révisions
            </button>
          ) : !p.missionDone ? (
            <button className="ag-btn wide" onClick={() => onLaunch({ type: "mission", unitId: unit.id })}>
              Continuer : lancer la mission orale « {unit.mission.title} »
            </button>
          ) : (
            <button className="ag-btn wide" onClick={back}>
              Expressions enregistrées · Retour à l'unité
            </button>
          )}
          {added ? (
            <button className="ag-btn ghost wide" onClick={back}>
              Retour à l'unité
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  /* ------------------------------ Vue Unité ---------------------------- */
  if (unit) {
    const p = unitProgress(unit, { courseProgress: progress, sessions: state.sessions, learning });
    const action = nextUnitAction(unit, p);
    const fit = describeUnitDiagnosticFit(unit, {
      lastDiag,
      weakReason: unitReason(weak, unit.id),
      acquired: false,
    });
    const nextUnitRow = path.rows.find((r) => r.available && !r.p.validated && r.unit.id !== unit.id);

    return (
      <div>
        <button className="ag-btn ghost sm" onClick={back}>
          Toutes les unités
        </button>
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <span className="ag-kicker">Base {unit.level} · Adapté à ton niveau {overall.level}</span>
          {fit ? <span className="ag-pill">{fit.badge}</span> : null}
        </div>
        <h2 className="ag-h" style={{ marginTop: 4 }}>{unit.title}</h2>
        <p className="ag-p" style={{ marginBottom: 10 }}>{unit.goal}</p>
        {fit ? <p className="ag-note ink" style={{ marginBottom: 10 }}>{fit.reason}.</p> : null}

        <div className="ag-bar gold">
          <i style={{ width: `${p.pct}%` }} />
        </div>
        <p className="ag-note" style={{ margin: "6px 0 14px" }}>
          {p.validated
            ? "Unité validée : cours maîtrisés et mission orale réussie."
            : `${p.pct} % complété · Cours interactifs adaptatifs (80 %) → 6 expressions → Mission orale.`}
        </p>

        {action.type !== "done" ? (
          <button className="ag-btn wide" style={{ marginBottom: 14 }} onClick={() => runUnitAction(unit, action)}>
            Continuer ({action.minutes} min) : {action.label}
          </button>
        ) : nextUnitRow ? (
          <button
            className="ag-btn wide"
            style={{ marginBottom: 14 }}
            onClick={() => {
              setUnitId(nextUnitRow.unit.id);
              setSub(null);
            }}
          >
            Passer à l'unité suivante : {nextUnitRow.unit.title}
          </button>
        ) : null}

        {p.lessons.map((l, i) => {
          const les = lessonById(l.id);
          const isNext = action.type === "lesson" && action.lessonId === l.id;
          return (
            <div className={`ag-stepcard${l.done ? " done" : ""}${isNext ? " cur" : ""}`} key={l.id}>
              <span className="mk">{l.done ? "✓" : i + 1}</span>
              <span className="tx">
                {les.title}
                <i>
                  {l.pct
                    ? `Score ${l.pct} % · Cours interactif en 4 étapes`
                    : "Déclic · Repérage · Pratique à ton niveau · Situation"}
                </i>
              </span>
              <button
                className={l.done ? "ag-btn ghost sm" : "ag-btn sm"}
                onClick={() => setSub({ type: "lesson", id: l.id })}
              >
                {l.done ? "Revoir" : "Commencer"}
              </button>
            </div>
          );
        })}

        <div className={`ag-stepcard${p.vocabDone ? " done" : ""}${action.type === "vocab" ? " cur" : ""}`}>
          <span className="mk">{p.vocabDone ? "✓" : p.lessons.length + 1}</span>
          <span className="tx">
            Six expressions à activer
            <i>{p.vocabDone ? "Ajoutées à tes révisions espacées" : "Écoute en contexte + ajout en 1 clic"}</i>
          </span>
          <button className={p.vocabDone ? "ag-btn ghost sm" : "ag-btn sm"} onClick={() => setSub({ type: "vocab" })}>
            {p.vocabDone ? "Revoir" : "Ouvrir"}
          </button>
        </div>

        <div className={`ag-stepcard${p.missionDone ? " done" : ""}${action.type === "mission" ? " cur" : ""}`}>
          <span className="mk">{p.missionDone ? "✓" : p.lessons.length + 2}</span>
          <span className="tx">
            Mission orale : {unit.mission.title}
            <i>{unit.mission.brief}</i>
          </span>
          <button
            className={p.missionDone ? "ag-btn ghost sm" : "ag-btn sm"}
            onClick={() => onLaunch({ type: "mission", unitId: unit.id })}
          >
            {p.missionDone ? "Refaire" : "Lancer"}
          </button>
        </div>
      </div>
    );
  }

  /* --------------------------- Vue d'ensemble du Parcours ---------------------- */
  const total = UNITS.length;
  const curRow = path.current;
  const curAction = curRow ? nextUnitAction(curRow.unit, curRow.p) : null;

  return (
    <div>
      {!onboarding.rigorous ? (
        <div className="ag-card ag-hero">
          <div className="ag-kicker gold">Personnalisation du parcours</div>
          <h2 className="ag-h" style={{ marginTop: 6 }}>
            Passe le test pour adapter les cours à ton vrai niveau
          </h2>
          <p className="ag-note ink" style={{ marginTop: 6 }}>
            {onboarding.doneParts > 0
              ? `Ton bilan est commencé (${onboarding.doneParts}/4 parties faites, ~${onboarding.remainingMin} min restantes). Termine-le pour débloquer directement ton niveau et cibler tes priorités.`
              : "Sans bilan, le parcours démarre au niveau A2+. En 4 courtes étapes, le test débloque automatiquement les unités déjà acquises et calibre la difficulté de chaque cours."}
          </p>
          <div className="ag-row" style={{ marginTop: 12 }}>
            <button className="ag-btn" onClick={() => onLaunch({ type: "diag" })}>
              {onboarding.doneParts > 0 ? `Reprendre mon bilan (${onboarding.doneParts}/4)` : "Passer le test de niveau"}
            </button>
          </div>
        </div>
      ) : null}

      <div className="ag-card">
        <div className="ag-row between">
          <span className="ag-kicker">Cours &amp; apprentissage</span>
          <span className="ag-pill">Niveau {overall.level} → {state.settings.targetLevel || "B2"}</span>
        </div>
        <h2 className="ag-h" style={{ marginTop: 6 }}>
          {validatedCount} unité{validatedCount > 1 ? "s" : ""} maîtrisée{validatedCount > 1 ? "s" : ""} sur {total}
        </h2>
        <div className="ag-bar gold">
          <i style={{ width: `${(validatedCount / total) * 100}%` }} />
        </div>
        <p className="ag-note" style={{ marginTop: 8 }}>
          {lastDiag
            ? `Cours calibrés sur ton bilan (${lastDiag.level}) : grammaire visuelle, assemblage de phrases, production orale à ton niveau et révisions espacées.`
            : "Apprends la mécanique de l'anglais étape par étape : formule visuelle, construction active, oral guidé et mémorisation."}
        </p>
        {curRow && curAction && curAction.type !== "done" ? (
          <button
            className="ag-btn wide"
            style={{ marginTop: 12 }}
            onClick={() => {
              setUnitId(curRow.unit.id);
              runUnitAction(curRow.unit, curAction);
            }}
          >
            Continuer mon cours : {curRow.unit.title} ({curAction.minutes} min)
          </button>
        ) : null}
      </div>

      {dueCount > 0 ? (
        <button
          className="ag-card ag-focus"
          style={{ marginBottom: 14 }}
          onClick={() => setSub({ type: "review" })}
        >
          <span className="ag-kicker gold">Mémorisation du jour · {dueCount} à consolider</span>
          <b>Ancrer mes erreurs et expressions</b>
          <span className="ad">
            Séance automatique sur les structures et les mots qui t'ont manqué récemment (intervalles 1, 3, 7 et 16 jours).
          </span>
          <span className="more">Lancer l'ancrage ({Math.min(5, Math.max(2, Math.ceil(dueCount / 3)))} min)</span>
        </button>
      ) : null}

      {STAGES.map((st) => (
        <div key={st.id}>
          <div className="ag-stage">
            <b>{st.title}</b>
            <span>{st.sub}</span>
          </div>
          {path.rows
            .filter((r) => r.unit.stage === st.id)
            .map((r) => {
              const cur = path.current && path.current.unit.id === r.unit.id;
              const fit = describeUnitDiagnosticFit(r.unit, {
                lastDiag,
                weakReason: unitReason(weak, r.unit.id),
                acquired: r.acquired,
              });
              const label = r.p.validated
                ? "Validée"
                : !r.available
                  ? "Verrouillée (passe le bilan)"
                  : r.p.pct > 0
                    ? `${r.p.pct} %`
                    : cur
                      ? "Recommandée"
                      : fit
                        ? fit.badge
                        : "Ouverte";
              return (
                <button
                  key={r.unit.id}
                  className={`ag-unit${cur && !r.p.validated ? " cur" : ""}${!r.available ? " locked" : ""}`}
                  disabled={!r.available}
                  onClick={() => {
                    setUnitId(r.unit.id);
                    setSub(null);
                  }}
                >
                  <div className="top">
                    <span>
                      Base {r.unit.level} · Unité {r.unit.id.slice(1)}
                    </span>
                    <span>{label}</span>
                  </div>
                  <div className="nm">{r.unit.title}</div>
                  <div className="gl">{r.unit.goal}</div>
                  {!r.p.validated && r.available && fit ? (
                    <div className="gl" style={{ color: "var(--gold)", marginTop: 4 }}>
                      {fit.reason}
                    </div>
                  ) : null}
                  {r.p.pct > 0 && !r.p.validated ? (
                    <div className="ag-bar gold" style={{ marginTop: 8 }}>
                      <i style={{ width: `${r.p.pct}%` }} />
                    </div>
                  ) : null}
                </button>
              );
            })}
        </div>
      ))}
    </div>
  );
}
