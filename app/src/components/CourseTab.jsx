/* Onglet Cours : fiches ciblées francophones + quiz mélangés. */

import React, { useMemo, useState } from "react";
import { COURSES } from "../data/content";
import { hasSpeechSynthesis, speakText } from "../lib/audio";
import { touchActivity } from "../lib/dates";
import { recordCourseProgress, shuffleQuiz } from "../lib/srs";

export function CourseTab({ state, persist, today, recs }) {
  const [openId, setOpenId] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const recIds = useMemo(() => new Set((recs || []).map((r) => r.course.id)), [recs]);
  const course = useMemo(() => COURSES.find((c) => c.id === openId) || null, [openId]);
  const canTTS = hasSpeechSynthesis();

  function startQuiz(c) {
    setQuiz(c.quiz.map((q) => shuffleQuiz(q)));
    setQIdx(0);
    setPicked(null);
    setScore(0);
    setDone(false);
  }

  function pickOption(optIdx) {
    if (picked !== null || !quiz) return;
    setPicked(optIdx);
    const correct = optIdx === quiz[qIdx].answer;
    const nextScore = score + (correct ? 1 : 0);
    if (correct) setScore(nextScore);

    if (qIdx + 1 >= quiz.length) {
      persist((prev) => ({
        ...prev,
        profile: touchActivity(
          {
            ...prev.profile,
            courseProgress: recordCourseProgress(
              prev.profile.courseProgress || {},
              course.id,
              nextScore,
              quiz.length,
              today
            )
          },
          today
        )
      }));
    }
  }

  function nextQuestion() {
    if (!quiz) return;
    if (qIdx + 1 >= quiz.length) {
      setDone(true);
    } else {
      setQIdx((i) => i + 1);
      setPicked(null);
    }
  }

  if (course) {
    return (
      <div>
        <button
          type="button"
          className="ag-btn ghost sm"
          style={{ marginTop: 10 }}
          onClick={() => {
            setOpenId(null);
            setQuiz(null);
            setDone(false);
          }}
        >
          ← Tous les cours
        </button>

        <div className="ag-kicker gold" style={{ marginTop: 14 }}>
          {course.level}
        </div>
        <h1 className="ag-title">{course.title}</h1>
        <p className="ag-sub">{course.summary}</p>

        {!quiz && (
          <>
            <div className="ag-card" style={{ marginTop: 16 }}>
              <div className="ag-kicker gold">Règle essentielle</div>
              <p className="ag-note ink" style={{ marginTop: 8 }}>
                {course.rule}
              </p>
            </div>

            <div className="ag-card">
              <div className="ag-kicker gold">Calques à éviter → Formes naturelles</div>
              {course.patterns.map((p, i) => (
                <div className="ag-item" key={i}>
                  <div className="ag-item-main">
                    <div>
                      <span className="wrong">{p.wrong}</span>
                      <span className="right">{p.right}</span>
                    </div>
                    {p.note ? (
                      <div className="ag-note" style={{ marginTop: 4 }}>
                        {p.note}
                      </div>
                    ) : null}
                  </div>
                  {canTTS && (
                    <button
                      type="button"
                      className="ag-btn ghost sm"
                      onClick={() =>
                        speakText(p.right, {
                          voiceURI: state.settings.voiceURI,
                          rate: state.settings.speechRate
                        })
                      }
                    >
                      Écouter
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button type="button" className="ag-btn wide" onClick={() => startQuiz(course)}>
              Faire le quiz ({course.quiz.length} questions)
            </button>
          </>
        )}

        {quiz && !done && (
          <div className="ag-card" style={{ marginTop: 16 }}>
            <div className="ag-kicker gold">
              Question {qIdx + 1} / {quiz.length}
            </div>
            <div className="ag-cue">{quiz[qIdx].q}</div>

            {quiz[qIdx].options.map((opt, idx) => {
              const cls =
                picked === null
                  ? ""
                  : idx === quiz[qIdx].answer
                    ? " right-pick"
                    : idx === picked
                      ? " wrong-pick"
                      : "";
              return (
                <button
                  key={idx}
                  type="button"
                  className={`ag-quiz-opt${cls}`}
                  disabled={picked !== null}
                  onClick={() => pickOption(idx)}
                >
                  {opt}
                </button>
              );
            })}

            {picked !== null && (
              <>
                <div className="ag-note ink" style={{ marginTop: 8 }}>
                  {quiz[qIdx].why}
                </div>
                <button
                  type="button"
                  className="ag-btn wide"
                  style={{ marginTop: 14 }}
                  onClick={nextQuestion}
                >
                  {qIdx + 1 >= quiz.length ? "Voir le résultat" : "Suivant"}
                </button>
              </>
            )}
          </div>
        )}

        {quiz && done && (
          <div className="ag-card ag-center" style={{ marginTop: 16 }}>
            <div className="ag-big">
              {Math.round((score / quiz.length) * 100)} %
            </div>
            <div className="ag-h" style={{ marginTop: 8 }}>
              {score} / {quiz.length} bonnes réponses
            </div>
            <div className="ag-row" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="ag-btn ghost"
                style={{ flex: 1 }}
                onClick={() => startQuiz(course)}
              >
                Recommencer
              </button>
              <button
                type="button"
                className="ag-btn"
                style={{ flex: 1 }}
                onClick={() => {
                  setOpenId(null);
                  setQuiz(null);
                  setDone(false);
                }}
              >
                Terminer
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <h1 className="ag-title">
        Cours <em>ciblés</em>
      </h1>
      <p className="ag-sub">
        Les points clés pour éliminer les réflexes francophones les plus tenaces.
      </p>

      <div style={{ marginTop: 16 }}>
        {COURSES.map((c) => {
          const prog = (state.profile.courseProgress || {})[c.id];
          const isRec = recIds.has(c.id);
          return (
            <button
              key={c.id}
              type="button"
              className={`ag-lesson${isRec ? " rec" : ""}`}
              style={{ width: "100%", textAlign: "left", color: "var(--ink)" }}
              onClick={() => setOpenId(c.id)}
            >
              <div className="ag-row between">
                <span className="ag-kicker gold">
                  {c.level} {isRec ? "· Recommandé" : ""}
                </span>
                <span className="ag-kicker">
                  {prog ? `Meilleur : ${prog.bestPct} %` : "Nouveau"}
                </span>
              </div>
              <div className="ag-obj-title">{c.title}</div>
              <div className="ag-note">{c.summary}</div>
              <div className="ag-bar">
                <i style={{ width: `${prog ? prog.bestPct : 0}%` }} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
