import React, { useState, useEffect, useRef, useMemo } from "react";
import { shuffleExercise } from "../pedagogy.js";
import { canSpeak, speak, cancelSpeech, getSR, canRecord, needsRecorder, listen, recordTurn, speechErrorMessage } from "../speech.js";
import { generateAdaptiveWorkshop, evaluateLessonTurn, transcribeWav } from "../gemini.js";
import {
  resolveLessonTarget,
  buildFallbackWorkshop,
  evaluateProductionLocally,
  computeCourseScore,
} from "../adaptiveCourse.js";

const STEPS = [
  { id: "discover", num: 1, label: "Déclic" },
  { id: "quiz", num: 2, label: "Repérage" },
  { id: "produce", num: 3, label: "À ton niveau" },
  { id: "roleplay", num: 4, label: "Situation" },
];

function VoiceOrTextCapture({ settings, disabled, placeholder, onSubmit }) {
  const useRecorder = needsRecorder();
  const hasVoice = Boolean(getSR()) || canRecord();
  const [mode, setMode] = useState(hasVoice ? "voice" : "text");
  const [phase, setPhase] = useState("idle"); // idle | listening | transcribing
  const [partial, setPartial] = useState("");
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState("");
  const listenerRef = useRef(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (listenerRef.current) listenerRef.current.stop();
    };
  }, []);

  async function startListening() {
    if (disabled || phase !== "idle") return;
    cancelSpeech();
    setErr("");
    setPartial("");
    setPhase("listening");

    if (useRecorder) {
      const rec = recordTurn({ silenceMs: settings.silenceMs || 1800, noSpeechMs: 10000, maxMs: 30000 });
      listenerRef.current = rec;
      const got = await rec.promise;
      listenerRef.current = null;
      if (!aliveRef.current) return;
      if (got.error) {
        setErr(speechErrorMessage(got.error));
        setMode("text");
        setPhase("idle");
        return;
      }
      if (!got.wavBase64) {
        setPhase("idle");
        return;
      }
      if (!String(settings.apiKey || "").trim()) {
        setErr("Clé Gemini requise sur cet appareil pour transcrire le micro : réponds par écrit ou ajoute ta clé.");
        setMode("text");
        setPhase("idle");
        return;
      }
      setPhase("transcribing");
      try {
        const txt = await transcribeWav({ apiKey: settings.apiKey, model: settings.model, wavBase64: got.wavBase64 });
        if (!aliveRef.current) return;
        setPhase("idle");
        if (txt && txt.trim()) onSubmit(txt.trim());
        else setErr("Aucune parole détectée. Réessaie plus près du micro.");
      } catch (e) {
        if (!aliveRef.current) return;
        setPhase("idle");
        setErr(e.message || "Transcription impossible.");
      }
      return;
    }

    const l = listen({
      lang: settings.recognitionLang || "en-US",
      silenceMs: settings.silenceMs || 1800,
      noSpeechMs: 10000,
      maxMs: 30000,
      onPartial: (t) => aliveRef.current && setPartial(t),
    });
    listenerRef.current = l;
    const r = await l.promise;
    listenerRef.current = null;
    if (!aliveRef.current) return;
    setPhase("idle");
    if (r.error) {
      setErr(speechErrorMessage(r.error));
      setMode("text");
      return;
    }
    if (r.transcript && r.transcript.trim()) onSubmit(r.transcript.trim());
    else setErr("Je n'ai rien entendu. Réessaie ou passe à l'écrit.");
  }

  function stopListening() {
    if (listenerRef.current) listenerRef.current.stop();
  }

  function sendTyped() {
    const t = typed.trim();
    if (!t || disabled) return;
    setTyped("");
    onSubmit(t);
  }

  return (
    <div className="ag-capture">
      {err ? <div className="ag-alert" style={{ margin: "8px 0" }}>{err}</div> : null}

      {mode === "voice" && hasVoice ? (
        <div>
          {phase === "listening" ? (
            <div className="ag-obj" style={{ marginTop: 8 }}>
              <div className="ag-kicker gold">Micro ouvert · parle en anglais</div>
              <p className="ag-you" style={{ marginTop: 6, fontSize: 19 }}>
                {partial || "J'écoute..."}
                <span className="ag-caret" />
              </p>
              <div className="ag-row" style={{ marginTop: 10 }}>
                <button className="ag-btn sm" onClick={stopListening}>
                  J'ai terminé
                </button>
              </div>
            </div>
          ) : phase === "transcribing" ? (
            <p className="ag-note ink" style={{ margin: "10px 0" }}>Transcription en cours...</p>
          ) : (
            <div className="ag-row" style={{ marginTop: 10 }}>
              <button className="ag-btn" disabled={disabled} onClick={startListening}>
                Parler en anglais
              </button>
              <button className="ag-btn ghost sm" disabled={disabled} onClick={() => setMode("text")}>
                Répondre par écrit
              </button>
            </div>
          )}
        </div>
      ) : (
        <div style={{ marginTop: 10 }}>
          <input
            className="ag-input"
            value={typed}
            disabled={disabled}
            placeholder={placeholder || "Ta phrase en anglais..."}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendTyped()}
          />
          <div className="ag-row" style={{ marginTop: 10 }}>
            <button className="ag-btn" disabled={disabled || !typed.trim()} onClick={sendTyped}>
              Valider ma phrase
            </button>
            {hasVoice ? (
              <button className="ag-btn ghost sm" disabled={disabled} onClick={() => setMode("voice")}>
                Passer à la voix
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdaptiveLesson({
  lesson,
  unit,
  state,
  today,
  weakSummary,
  nextAfterLesson,
  onComplete,
  onGapWord,
  onContinueNext,
  onBack,
}) {
  const settings = state.settings || {};
  const hasKey = Boolean(String(settings.apiKey || "").trim());
  const target = useMemo(() => resolveLessonTarget(lesson, state.profile, today), [lesson, state.profile, today]);

  const [step, setStep] = useState("discover"); // discover | quiz | produce | roleplay | summary
  const [patternIdx, setPatternIdx] = useState(0);

  // Étape 2 : Repérage rapide (3 questions tirées de la leçon)
  const [quizItems] = useState(() =>
    lesson.exercises
      .slice(0, 3)
      .map((ex) => shuffleExercise(ex))
  );
  const [qIdx, setQIdx] = useState(0);
  const [qPicked, setQPicked] = useState(null);
  const [qCorrect, setQCorrect] = useState(0);

  // Atelier adaptatif (généré par Gemini au niveau de l'élève en arrière-plan pendant les étapes 1-2)
  const [workshop, setWorkshop] = useState(() => buildFallbackWorkshop(lesson, target.targetLevel));
  const [wsLoading, setWsLoading] = useState(false);

  // Étape 3 : Production active (3 phrases calibrées au niveau)
  const [pIdx, setPIdx] = useState(0);
  const [pSaid, setPSaid] = useState("");
  const [pEval, setPEval] = useState(null);
  const [pJudging, setPJudging] = useState(false);
  const [prodScores, setProdScores] = useState([]);

  // Étape 4 : Mise en situation orale
  const [rpSaid, setRpSaid] = useState("");
  const [rpEval, setRpEval] = useState(null);
  const [rpJudging, setRpJudging] = useState(false);

  // Résultat final
  const [finalResult, setFinalResult] = useState(null);

  useEffect(() => () => cancelSpeech(), []);

  // Pré-génération de l'atelier adaptatif Gemini dès l'ouverture du cours
  useEffect(() => {
    const fallback = buildFallbackWorkshop(lesson, target.targetLevel);
    setWorkshop(fallback);
    if (!hasKey) return undefined;
    const ctrl = new AbortController();
    setWsLoading(true);
    generateAdaptiveWorkshop({
      apiKey: settings.apiKey,
      model: settings.model,
      lesson,
      measuredLevel: target.measuredLevel,
      targetLevel: target.targetLevel,
      weakSummary,
      interests: settings.interests || [],
      signal: ctrl.signal,
    })
      .then((ws) => {
        setWorkshop(ws);
        setWsLoading(false);
      })
      .catch(() => {
        setWsLoading(false);
      });
    return () => ctrl.abort();
  }, [lesson.id, hasKey, target.targetLevel, target.measuredLevel]);

  // Lecture automatique de la question du collègue à l'étape 4
  useEffect(() => {
    if (step === "roleplay" && workshop.roleplay && canSpeak()) {
      speak(workshop.roleplay.coachQuestionEn, { voiceURI: settings.voiceURI, rate: settings.speechRate });
    }
  }, [step]);

  const stepIndex = STEPS.findIndex((s) => s.id === step);

  /* ---- Étape 2 : Quiz ---- */
  function pickQuiz(n) {
    if (qPicked !== null) return;
    setQPicked(n);
    if (n === quizItems[qIdx].answer) setQCorrect((c) => c + 1);
  }

  function nextQuiz() {
    if (qIdx + 1 >= quizItems.length) {
      setStep("produce");
    } else {
      setQIdx((x) => x + 1);
      setQPicked(null);
    }
  }

  /* ---- Étape 3 : Production active ---- */
  async function submitProduction(answerText) {
    const prompt = workshop.prompts[pIdx];
    setPSaid(answerText);
    setPJudging(true);
    let res = null;
    if (hasKey) {
      try {
        res = await evaluateLessonTurn({
          apiKey: settings.apiKey,
          model: settings.model,
          lessonTitle: lesson.title,
          lessonRuleFr: lesson.introFr,
          targetLevel: workshop.targetLevel,
          mode: "production",
          promptText: `${prompt.situationFr} — ${prompt.cueFr}`,
          referenceEn: prompt.targetEn,
          learnerEn: answerText,
        });
        if (res.newGapWord && onGapWord) onGapWord(res.newGapWord);
      } catch {
        res = null;
      }
    }
    if (!res) res = evaluateProductionLocally(answerText, prompt);
    setPEval(res);
    setPJudging(false);
  }

  function nextProduction() {
    const sc = pEval ? pEval.score : 0;
    const updated = [...prodScores, sc];
    setProdScores(updated);
    setPSaid("");
    setPEval(null);
    if (pIdx + 1 >= workshop.prompts.length) {
      setStep("roleplay");
    } else {
      setPIdx((x) => x + 1);
    }
  }

  function retryProduction() {
    setPSaid("");
    setPEval(null);
  }

  /* ---- Étape 4 : Mise en situation ---- */
  async function submitRoleplay(answerText) {
    const rp = workshop.roleplay;
    setRpSaid(answerText);
    setRpJudging(true);
    let res = null;
    if (hasKey) {
      try {
        res = await evaluateLessonTurn({
          apiKey: settings.apiKey,
          model: settings.model,
          lessonTitle: lesson.title,
          lessonRuleFr: lesson.introFr,
          targetLevel: workshop.targetLevel,
          mode: "roleplay",
          promptText: `Colleague asks: "${rp.coachQuestionEn}" (${rp.contextFr})`,
          referenceEn: rp.sampleAnswerEn,
          learnerEn: answerText,
        });
        if (res.newGapWord && onGapWord) onGapWord(res.newGapWord);
      } catch {
        res = null;
      }
    }
    if (!res) {
      res = evaluateProductionLocally(answerText, {
        targetEn: rp.sampleAnswerEn,
        acceptedEn: [rp.sampleAnswerEn],
        focusNoteFr: rp.hintFr,
      });
    }
    setRpEval(res);
    setRpJudging(false);
  }

  function finalizeCourse() {
    const quizPct = Math.round((qCorrect / Math.max(1, quizItems.length)) * 100);
    const rpScore = rpEval ? rpEval.score : null;
    const summary = computeCourseScore({
      quizPct,
      productionScores: prodScores,
      roleplayScore: rpScore,
    });
    setFinalResult(summary);
    setStep("summary");
    onComplete(summary.totalPct, target);
  }

  const patterns = lesson.patterns || [];
  const curPattern = patterns[patternIdx] || patterns[0];

  return (
    <div className="ag-card ag-course">
      <div className="ag-row between">
        <button className="ag-btn ghost sm" onClick={onBack}>
          {unit ? `Unité : ${unit.title}` : "Parcours"}
        </button>
        <span className="ag-pill">
          {target.fromDiagnostic ? `Calibré ${target.targetLevel}` : `Cible ${target.targetLevel}`}
        </span>
      </div>

      <div style={{ marginTop: 14 }}>
        <div className="ag-kicker">
          {target.fromDiagnostic
            ? `Ton niveau mesuré : ${target.measuredLevel} · Cours adapté en ${target.targetLevel}`
            : `Base ${lesson.level} · Zone de progression ${target.targetLevel}`}
        </div>
        <h2 className="ag-h" style={{ marginTop: 4 }}>{lesson.title}</h2>
      </div>

      {step !== "summary" ? (
        <div className="ag-stepper" aria-label="Étapes du cours">
          {STEPS.map((s, idx) => (
            <div
              key={s.id}
              className={`ag-stepdot${idx === stepIndex ? " cur" : idx < stepIndex ? " done" : ""}`}
            >
              <span>{idx < stepIndex ? "✓" : s.num}</span>
              <i>{s.label}</i>
            </div>
          ))}
        </div>
      ) : null}

      {/* ================= ÉTAPE 1 : DÉCLIC ================= */}
      {step === "discover" && (
        <div style={{ marginTop: 14 }}>
          <p className="ag-p" style={{ marginBottom: 12 }}>{lesson.introFr}</p>
          <div className="ag-obj">
            <div className="ag-kicker gold">Le piège francophone</div>
            <p className="ag-note ink" style={{ marginTop: 4 }}>{lesson.whyFr}</p>
          </div>

          {curPattern ? (
            <div className="ag-pair" style={{ marginTop: 12 }}>
              <div className="ag-row between">
                <span className="tag">
                  Exemple {patternIdx + 1} sur {patterns.length}
                </span>
                {canSpeak() ? (
                  <button
                    className="ag-btn ghost sm"
                    onClick={() => speak(curPattern.right, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                  >
                    Écouter
                  </button>
                ) : null}
              </div>
              <div className="was" style={{ marginTop: 8 }}>{curPattern.wrong}</div>
              <div className="now big" style={{ marginTop: 4 }}>{curPattern.right}</div>
              <p className="ag-note" style={{ marginTop: 6 }}>{curPattern.noteFr}</p>

              {patterns.length > 1 ? (
                <div className="ag-row" style={{ marginTop: 10 }}>
                  {patterns.map((_, idx) => (
                    <button
                      key={idx}
                      className="ag-chip"
                      style={{ minHeight: 32, padding: "4px 12px", fontSize: 12 }}
                      data-on={idx === patternIdx ? "1" : "0"}
                      onClick={() => setPatternIdx(idx)}
                    >
                      Cas {idx + 1}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="ag-row" style={{ marginTop: 14 }}>
            <button className="ag-btn wide" onClick={() => setStep("quiz")}>
              Passer au repérage rapide (3 questions)
            </button>
          </div>
        </div>
      )}

      {/* ================= ÉTAPE 2 : REPÉRAGE ================= */}
      {step === "quiz" && (
        <div style={{ marginTop: 14 }}>
          <div className="ag-tag">
            Repérage {qIdx + 1} / {quizItems.length}
          </div>
          <div className="ag-cue" style={{ fontSize: 20 }}>
            {quizItems[qIdx].q}
          </div>
          {quizItems[qIdx].options.map((opt, n) => {
            const cls =
              qPicked === null
                ? ""
                : n === quizItems[qIdx].answer
                  ? " right-pick"
                  : n === qPicked
                    ? " wrong-pick"
                    : "";
            return (
              <button
                key={n}
                className={`ag-quiz-opt${cls}`}
                onClick={() => pickQuiz(n)}
                disabled={qPicked !== null && n !== qPicked && n !== quizItems[qIdx].answer}
              >
                {opt}
              </button>
            );
          })}
          {qPicked !== null && (
            <>
              <p className="ag-note ink" style={{ margin: "6px 0 12px" }}>
                {qPicked === quizItems[qIdx].answer ? "Exact. " : "Attention au calque. "}
                {quizItems[qIdx].why}
              </p>
              <div className="ag-row">
                {canSpeak() ? (
                  <button
                    className="ag-btn ghost sm"
                    onClick={() =>
                      speak(quizItems[qIdx].options[quizItems[qIdx].answer], {
                        voiceURI: settings.voiceURI,
                        rate: settings.speechRate,
                      })
                    }
                  >
                    Écouter
                  </button>
                ) : null}
                <button className="ag-btn" onClick={nextQuiz}>
                  {qIdx + 1 >= quizItems.length ? `Passer à la pratique (${workshop.targetLevel})` : "Question suivante"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ================= ÉTAPE 3 : PRODUCTION À TON NIVEAU ================= */}
      {step === "produce" && (
        <div style={{ marginTop: 14 }}>
          {wsLoading ? (
            <p className="ag-note ink">Adaptation des mises en situation à ton niveau {target.targetLevel}...</p>
          ) : null}

          {workshop.nuanceFr && pIdx === 0 ? (
            <div className="ag-obj" style={{ marginBottom: 12 }}>
              <div className="ag-kicker gold">
                Focus niveau {workshop.targetLevel} {workshop.source === "gemini" ? "· sur mesure" : ""}
              </div>
              <p className="ag-note ink" style={{ marginTop: 4 }}>{workshop.nuanceFr}</p>
            </div>
          ) : null}

          {(() => {
            const prompt = workshop.prompts[pIdx] || workshop.prompts[0];
            return (
              <div>
                <div className="ag-row between">
                  <span className="ag-tag">
                    Production {pIdx + 1} / {workshop.prompts.length} · {prompt.situationFr}
                  </span>
                </div>
                <div className="ag-cue" style={{ fontSize: 22, marginTop: 8 }}>
                  {prompt.cueFr}
                </div>
                <p className="ag-note">Exprime cette idée en anglais naturel en appliquant la structure du cours.</p>

                {!pEval ? (
                  pJudging ? (
                    <p className="ag-note ink" style={{ marginTop: 12 }}>Analyse de ta phrase...</p>
                  ) : (
                    <VoiceOrTextCapture
                      key={`prod_${pIdx}`}
                      settings={settings}
                      disabled={pJudging}
                      placeholder="Exprime cette phrase en anglais..."
                      onSubmit={submitProduction}
                    />
                  )
                ) : (
                  <div style={{ marginTop: 12 }}>
                    <div className="ag-pair">
                      <div className="ag-row between">
                        <span className="tag">Tu as dit</span>
                        <span className="ag-pill">{pEval.passed ? "Validé" : "À ajuster"} · {pEval.score} %</span>
                      </div>
                      <div className={`was${pEval.passed ? " plain" : ""}`} style={{ marginTop: 4 }}>
                        {pSaid}
                      </div>
                      <div className="tag" style={{ marginTop: 10 }}>Formulation naturelle ({workshop.targetLevel})</div>
                      <div className="now big">{pEval.betterEn}</div>
                      <p className="ag-note ink" style={{ marginTop: 6 }}>{pEval.feedbackFr}</p>
                    </div>
                    <div className="ag-row" style={{ marginTop: 10 }}>
                      {canSpeak() ? (
                        <button
                          className="ag-btn ghost sm"
                          onClick={() => speak(pEval.betterEn, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                        >
                          Écouter le modèle
                        </button>
                      ) : null}
                      {!pEval.passed ? (
                        <button className="ag-btn ghost sm" onClick={retryProduction}>
                          Réessayer
                        </button>
                      ) : null}
                      <button className="ag-btn" onClick={nextProduction}>
                        {pIdx + 1 >= workshop.prompts.length ? "Dernière étape : mise en situation" : "Phrase suivante"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* ================= ÉTAPE 4 : MISE EN SITUATION ================= */}
      {step === "roleplay" && workshop.roleplay && (
        <div style={{ marginTop: 14 }}>
          <div className="ag-kicker gold">Mise en situation réelle · {workshop.roleplay.contextFr}</div>
          <div className="ag-pair" style={{ marginTop: 10 }}>
            <div className="ag-row between">
              <span className="tag">Ton interlocuteur te demande</span>
              {canSpeak() ? (
                <button
                  className="ag-btn ghost sm"
                  onClick={() =>
                    speak(workshop.roleplay.coachQuestionEn, {
                      voiceURI: settings.voiceURI,
                      rate: settings.speechRate,
                    })
                  }
                >
                  Réécouter
                </button>
              ) : null}
            </div>
            <div className="now big" style={{ marginTop: 6 }}>
              “{workshop.roleplay.coachQuestionEn}”
            </div>
            {workshop.roleplay.hintFr ? (
              <p className="ag-note" style={{ marginTop: 6 }}>
                Objectif : {workshop.roleplay.hintFr}
              </p>
            ) : null}
          </div>

          {!rpEval ? (
            rpJudging ? (
              <p className="ag-note ink" style={{ marginTop: 12 }}>Le coach évalue ta réplique...</p>
            ) : (
              <VoiceOrTextCapture
                key="rp_turn"
                settings={settings}
                disabled={rpJudging}
                placeholder="Réponds directement en anglais..."
                onSubmit={submitRoleplay}
              />
            )
          ) : (
            <div style={{ marginTop: 12 }}>
              <div className="ag-pair">
                <div className="ag-row between">
                  <span className="tag">Ta réponse</span>
                  <span className="ag-pill">{rpEval.score} %</span>
                </div>
                <div className={`was${rpEval.passed ? " plain" : ""}`} style={{ marginTop: 4 }}>{rpSaid}</div>
                <div className="tag" style={{ marginTop: 10 }}>Version naturelle</div>
                <div className="now big">{rpEval.betterEn}</div>
                <p className="ag-note ink" style={{ marginTop: 6 }}>{rpEval.feedbackFr}</p>
              </div>
              <div className="ag-row" style={{ marginTop: 12 }}>
                {canSpeak() ? (
                  <button
                    className="ag-btn ghost sm"
                    onClick={() => speak(rpEval.betterEn, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                  >
                    Écouter
                  </button>
                ) : null}
                {!rpEval.passed ? (
                  <button
                    className="ag-btn ghost sm"
                    onClick={() => {
                      setRpSaid("");
                      setRpEval(null);
                    }}
                  >
                    Reformuler
                  </button>
                ) : null}
                <button className="ag-btn" onClick={finalizeCourse}>
                  Terminer ce cours
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= BILAN DU COURS & ENCHAÎNEMENT ================= */}
      {step === "summary" && finalResult && (
        <div style={{ marginTop: 16 }}>
          <div className="ag-kicker gold">
            {finalResult.validated ? "Cours validé" : "À consolider (80 % requis pour valider)"}
          </div>
          <div className="ag-big" style={{ marginTop: 4 }}>{finalResult.totalPct} %</div>
          <div className="ag-kpis" style={{ marginTop: 12 }}>
            <div className="ag-kpi">
              <b>{finalResult.quizPct} %</b>
              <span>Repérage</span>
            </div>
            <div className="ag-kpi">
              <b>{finalResult.productionPct} %</b>
              <span>Production {workshop.targetLevel}</span>
            </div>
            <div className="ag-kpi">
              <b>{finalResult.roleplayPct} %</b>
              <span>Situation</span>
            </div>
          </div>
          <p className="ag-p" style={{ marginTop: 14 }}>
            {finalResult.validated
              ? `Structure maîtrisée au niveau ${workshop.targetLevel}. Ton niveau continu a été mis à jour : enchaîne directement avec la suite.`
              : "Tu as vu les points clés, mais quelques automatismes hésitent encore. Tu peux recommencer l'atelier ou continuer l'unité."}
          </p>

          <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 10 }}>
            {nextAfterLesson && finalResult.validated ? (
              <button className="ag-btn wide" onClick={onContinueNext}>
                Continuer : {nextAfterLesson.label}
              </button>
            ) : null}
            {!finalResult.validated ? (
              <button
                className="ag-btn wide"
                onClick={() => {
                  setStep("produce");
                  setPIdx(0);
                  setProdScores([]);
                  setPEval(null);
                  setRpEval(null);
                }}
              >
                Refaire la pratique orale
              </button>
            ) : null}
            <button className="ag-btn ghost wide" onClick={onBack}>
              {unit ? "Retour à l'unité" : "Retour au parcours"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
