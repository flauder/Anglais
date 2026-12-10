import React, { useState, useEffect, useMemo } from "react";
import { markActivity, shuffleExercise, updateCourseProgress, buildWordCard, wordCardId, normText } from "../pedagogy.js";
import { STAGES, UNITS, ALL_LESSONS, lessonById, buildPath, unitProgress, nextUnitAction, markDay, bumpDay } from "../units.js";
import { canSpeak, speak, cancelSpeech } from "../speech.js";
import { buildWeaknessProfile, unitBoost, unitReason } from "../weakness.js";
import { applyItems, levelIdx } from "../ability.js";

function Quiz({ lesson, onFinish, onClose }) {
  const [items] = useState(() => lesson.exercises.map((ex) => shuffleExercise(ex)));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);

  const ex = items[i];

  function pick(n) {
    if (picked !== null) return;
    setPicked(n);
    if (n === ex.answer) setCorrect((c) => c + 1);
  }

  function next() {
    if (i + 1 >= items.length) {
      const pct = Math.round(((correct) / items.length) * 100);
      onFinish(pct);
      setDone(true);
    } else {
      setI(i + 1);
      setPicked(null);
    }
  }

  if (done) {
    const pct = Math.round((correct / items.length) * 100);
    return (
      <div>
        <div className="ag-big">{pct} %</div>
        <p className="ag-p" style={{ marginTop: 10 }}>
          {correct} bonne{correct > 1 ? "s" : ""} réponse{correct > 1 ? "s" : ""} sur {items.length}.{" "}
          {pct >= 80 ? "La structure est en place : retrouve-la maintenant dans une session orale." : "Relis les exemples de la leçon, puis recommence."}
        </p>
        <div className="ag-row">
          <button className="ag-btn" onClick={onClose}>
            Retour à la leçon
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="ag-tag">
        Question {i + 1}/{items.length}
      </div>
      <div className="ag-cue" style={{ fontSize: 18 }}>
        {ex.q}
      </div>
      {ex.options.map((opt, n) => {
        const cls = picked === null ? "" : n === ex.answer ? " right-pick" : n === picked ? " wrong-pick" : "";
        return (
          <button key={n} className={`ag-quiz-opt${cls}`} onClick={() => pick(n)} disabled={picked !== null && n !== picked && n !== ex.answer}>
            {opt}
          </button>
        );
      })}
      {picked !== null && (
        <>
          <p className="ag-note ink" style={{ margin: "6px 0 12px" }}>
            {picked === ex.answer ? "Correct. " : "Pas tout à fait. "}
            {ex.why}
          </p>
          <div className="ag-row">
            {canSpeak() && (
              <button className="ag-btn ghost sm" onClick={() => speak(ex.options[ex.answer])}>
                Écouter la bonne phrase
              </button>
            )}
            <button className="ag-btn" onClick={next}>
              {i + 1 >= items.length ? "Voir le résultat" : "Suivante"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function ParcoursTab({ state, persist, today, request, clearRequest, onLaunch }) {
  const [unitId, setUnitId] = useState(null);
  const [sub, setSub] = useState(null); // { type: "lesson", id } | { type: "vocab" }
  const [quizOn, setQuizOn] = useState(false);
  const progress = state.profile.courseProgress || {};
  const learning = state.profile.learning || { vocabAdded: {}, dayLog: {} };
  const diag = state.profile.diag || { history: [] };
  const lastDiag = diag.history[diag.history.length - 1] || null;

  const weak = useMemo(() => buildWeaknessProfile({ sessions: state.sessions, errors: state.errors, vocabCards: state.profile.vocabCards || [], pronunciation: state.profile.pronunciation || [] }), [state.sessions, state.errors, state.profile.vocabCards, state.profile.pronunciation]);
  const path = useMemo(
    () =>
      buildPath({
        courseProgress: progress,
        sessions: state.sessions,
        learning,
        measuredLevel: lastDiag ? lastDiag.level : null,
        weakTopics: lastDiag ? lastDiag.weakTopics || {} : {},
        boost: unitBoost(weak),
      }),
    [progress, state.sessions, learning, lastDiag, weak]
  );

  useEffect(() => {
    if (!request) return;
    setUnitId(request.unitId || null);
    setQuizOn(false);
    if (request.action && request.action.type === "lesson") setSub({ type: "lesson", id: request.action.lessonId });
    else if (request.action && request.action.type === "vocab") setSub({ type: "vocab" });
    else setSub(null);
    clearRequest();
  }, [request]);

  useEffect(() => () => cancelSpeech(), []);

  const unit = UNITS.find((u) => u.id === unitId) || null;
  const validatedCount = path.rows.filter((r) => r.p.validated).length;

  const VOCAB_LESSONS = ["les_faux_amis", "les_phrasal", "les_calques"];

  function finishQuiz(lessonId, pct) {
    const lesson = lessonById(lessonId);
    const right = Math.round((pct / 100) * 5);
    const items = Array.from({ length: 5 }, (_, k) => ({ b: levelIdx(lesson.level), correct: k < right, guess: 0.5 }));
    const domain = VOCAB_LESSONS.includes(lessonId) ? "vocabulary" : "grammar";
    persist((prev) => ({
      ...prev,
      profile: applyItems(bumpDay(
        markDay({ ...markActivity(prev.profile, today), courseProgress: updateCourseProgress(prev.profile.courseProgress, lessonId, pct, today) }, "learn", today),
        today,
        { lessons: 1, lessonsPassed: pct >= 80 ? 1 : 0 }
      ), domain, items, `Exercices « ${lesson.title} » : ${pct} %`, today),
    }));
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
        learning: { ...(prev.profile.learning || { dayLog: {} }), vocabAdded: { ...((prev.profile.learning || {}).vocabAdded || {}), [u.id]: today } },
      };
      return { ...prev, profile: markDay(profile, "learn", today) };
    });
  }

  function back() {
    cancelSpeech();
    if (sub) {
      setSub(null);
      setQuizOn(false);
    } else setUnitId(null);
  }

  /* ---------------------------- Leçon ---------------------------- */
  if (sub && sub.type === "lesson") {
    const lesson = lessonById(sub.id);
    const prog = progress[lesson.id];
    return (
      <div className="ag-card">
        <button className="ag-btn ghost sm" onClick={back}>
          {unit ? "Retour à l'unité" : "Retour"}
        </button>
        <div className="ag-kicker" style={{ marginTop: 14 }}>
          Niveau {lesson.level}
        </div>
        <h2 className="ag-h">{lesson.title}</h2>
        {quizOn ? (
          <Quiz key={lesson.id} lesson={lesson} onFinish={(pct) => finishQuiz(lesson.id, pct)} onClose={() => setQuizOn(false)} />
        ) : (
          <>
            <p className="ag-p">{lesson.introFr}</p>
            <div className="ag-obj">
              <div className="ag-kicker">Pourquoi tu te trompes</div>
              <p className="ag-note ink">{lesson.whyFr}</p>
            </div>
            {lesson.patterns.map((p, n) => (
              <div className="ag-item" key={n}>
                <div className="ag-item-main">
                  <div>
                    <b className="wrong">{p.wrong}</b>
                  </div>
                  <div style={{ marginTop: 2 }}>
                    <b className="right">{p.right}</b>
                  </div>
                  <p className="ag-note" style={{ marginTop: 4 }}>
                    {p.noteFr}
                  </p>
                </div>
                {canSpeak() && (
                  <button className="ag-btn ghost sm" onClick={() => speak(p.right, { voiceURI: state.settings.voiceURI, rate: state.settings.speechRate })}>
                    Écouter
                  </button>
                )}
              </div>
            ))}
            <p className="ag-tag" style={{ margin: "10px 0" }}>
              {prog ? `Meilleur score : ${prog.bestPct} % · ${prog.attempts} essai${prog.attempts > 1 ? "s" : ""} (80 % pour valider)` : "Pas encore d'exercice fait"}
            </p>
            <div className="ag-row">
              <button className="ag-btn" onClick={() => setQuizOn(true)}>
                Faire les 5 exercices
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  /* --------------------------- Vocabulaire ------------------------- */
  if (sub && sub.type === "vocab" && unit) {
    const added = Boolean(learning.vocabAdded && learning.vocabAdded[unit.id]);
    return (
      <div>
        <button className="ag-btn ghost sm" onClick={back}>
          Retour à l'unité
        </button>
        <h2 className="ag-h" style={{ marginTop: 14 }}>
          Six mots à retenir
        </h2>
        <p className="ag-note">Écoute chaque mot dans sa phrase. En les ajoutant, ils reviennent dans tes révisions à intervalles espacés.</p>
        {unit.vocab.map((w) => (
          <div className="ag-flash" key={w.word}>
            <div className="ag-row between">
              <b>{w.word}</b>
              {canSpeak() && (
                <button className="ag-btn ghost sm" onClick={() => speak(w.exampleEn, { voiceURI: state.settings.voiceURI, rate: state.settings.speechRate })}>
                  Écouter
                </button>
              )}
            </div>
            <p>{w.meaningFr}</p>
            <p className="ag-note ink" style={{ marginTop: 4 }}>{w.exampleEn}</p>
          </div>
        ))}
        <div className="ag-row" style={{ marginTop: 12 }}>
          <button className="ag-btn" onClick={() => addVocab(unit)} disabled={added}>
            {added ? "Ajoutés à tes révisions" : "Ajouter à mes révisions"}
          </button>
        </div>
      </div>
    );
  }

  /* ------------------------------ Unité ---------------------------- */
  if (unit) {
    const p = unitProgress(unit, { courseProgress: progress, sessions: state.sessions, learning });
    const action = nextUnitAction(unit, p);
    return (
      <div>
        <button className="ag-btn ghost sm" onClick={back}>
          Toutes les unités
        </button>
        <div className="ag-kicker" style={{ marginTop: 14 }}>
          Niveau {unit.level}
        </div>
        <h2 className="ag-h">{unit.title}</h2>
        <p className="ag-p">{unit.goal}</p>
        <div className="ag-bar gold">
          <i style={{ width: `${p.pct}%` }} />
        </div>
        <p className="ag-note" style={{ margin: "6px 0 14px" }}>
          {p.validated ? "Unité validée : exercices à 80 % et mission réussie." : `${p.pct} % : valide chaque leçon à 80 %, apprends les mots, puis réussis la mission orale.`}
        </p>

        {p.lessons.map((l, i) => {
          const les = lessonById(l.id);
          return (
            <div className={`ag-stepcard${l.done ? " done" : ""}`} key={l.id}>
              <span className="mk">{l.done ? "✓" : i + 1}</span>
              <span className="tx">
                {les.title}
                <i>{l.pct ? `Meilleur score ${l.pct} %` : "Leçon et 5 exercices"}</i>
              </span>
              <button className={l.done ? "ag-btn ghost sm" : "ag-btn sm"} onClick={() => { setSub({ type: "lesson", id: l.id }); setQuizOn(false); }}>
                {l.done ? "Revoir" : "Ouvrir"}
              </button>
            </div>
          );
        })}
        <div className={`ag-stepcard${p.vocabDone ? " done" : ""}`}>
          <span className="mk">{p.vocabDone ? "✓" : p.lessons.length + 1}</span>
          <span className="tx">
            Six mots à retenir
            <i>{p.vocabDone ? "Ajoutés à tes révisions" : "À écouter puis ajouter"}</i>
          </span>
          <button className={p.vocabDone ? "ag-btn ghost sm" : "ag-btn sm"} onClick={() => setSub({ type: "vocab" })}>
            {p.vocabDone ? "Revoir" : "Ouvrir"}
          </button>
        </div>
        <div className={`ag-stepcard${p.missionDone ? " done" : ""}`}>
          <span className="mk">{p.missionDone ? "✓" : p.lessons.length + 2}</span>
          <span className="tx">
            Mission orale : {unit.mission.title}
            <i>{unit.mission.brief}</i>
          </span>
          <button className={p.missionDone ? "ag-btn ghost sm" : "ag-btn sm"} onClick={() => onLaunch({ type: "mission", unitId: unit.id })}>
            {p.missionDone ? "Refaire" : "Lancer"}
          </button>
        </div>
        {action.type !== "done" ? (
          <p className="ag-note" style={{ marginTop: 10 }}>
            Prochaine étape conseillée : {action.label.toLowerCase()}.
          </p>
        ) : null}
      </div>
    );
  }

  /* --------------------------- Vue d'ensemble ---------------------- */
  const total = UNITS.length;
  return (
    <div>
      <div className="ag-card">
        <div className="ag-kicker">Ton parcours</div>
        <h2 className="ag-h" style={{ marginTop: 4 }}>
          {validatedCount} unité{validatedCount > 1 ? "s" : ""} validée{validatedCount > 1 ? "s" : ""} sur {total}
        </h2>
        <div className="ag-bar gold">
          <i style={{ width: `${(validatedCount / total) * 100}%` }} />
        </div>
        <p className="ag-note" style={{ marginTop: 8 }}>
          {lastDiag
            ? `Le parcours s'appuie sur ton bilan (niveau ${lastDiag.level}) : les unités plus faciles que ton niveau sont déjà ouvertes.`
            : "Fais le bilan de niveau pour que le parcours se personnalise. En attendant, avance dans l'ordre."}
        </p>
      </div>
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
              const label = r.p.validated ? "Validée" : !r.available ? "À débloquer" : r.p.pct > 0 ? `${r.p.pct} %` : cur ? "Prochaine" : r.acquired ? "Probablement acquise" : "À faire";
              return (
                <button key={r.unit.id} className={`ag-unit${cur && !r.p.validated ? " cur" : ""}${!r.available ? " locked" : ""}`} disabled={!r.available} onClick={() => { setUnitId(r.unit.id); setSub(null); }}>
                  <div className="top">
                    <span>
                      {r.unit.level} · Unité {r.unit.id.slice(1)}
                    </span>
                    <span>{label}</span>
                  </div>
                  <div className="nm">{r.unit.title}</div>
                  <div className="gl">{r.unit.goal}</div>
                  {!r.p.validated && r.available && unitReason(weak, r.unit.id) ? <div className="gl" style={{ color: "var(--gold)" }}>Conseillée pour : {unitReason(weak, r.unit.id).toLowerCase()}</div> : null}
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
      <details className="ag-card" style={{ marginTop: 14 }}>
        <summary style={{ cursor: "pointer", fontSize: 13, color: "var(--muted)" }}>Bibliothèque : toutes les leçons</summary>
        <div style={{ marginTop: 10 }}>
          {ALL_LESSONS.map((l) => (
            <button key={l.id} className="ag-linkbtn" style={{ textAlign: "left", padding: "8px 0" }} onClick={() => { setUnitId(null); setSub({ type: "lesson", id: l.id }); setQuizOn(false); }}>
              {l.level} · {l.title} {progress[l.id] ? `(${progress[l.id].bestPct} %)` : ""}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
