import React, { useState, useEffect, useRef, useMemo } from "react";
import { shuffleExercise } from "../pedagogy.js";
import { canSpeak, speak, cancelSpeech, getSR, canRecord, needsRecorder, listen, recordTurn, speechErrorMessage } from "../speech.js";
import { generateAdaptiveWorkshop, evaluateLessonTurn, transcribeWav } from "../gemini.js";
import {
  resolveLessonTarget,
  getLessonBlueprint,
  buildSentenceBuilderItems,
  buildFallbackWorkshop,
  evaluateProductionLocally,
  computeCourseScore,
} from "../adaptiveCourse.js";

const STEPS = [
  { id: "blueprint", num: 1, label: "Mécanique" },
  { id: "build", num: 2, label: "Construire" },
  { id: "produce", num: 3, label: "Parler" },
  { id: "roleplay", num: 4, label: "Dialogue" },
];

function VoiceOrTextCapture({ settings, disabled, placeholder, onSubmit }) {
  const useRecorder = needsRecorder();
  const hasVoice = Boolean(getSR()) || canRecord();
  const [mode, setMode] = useState(hasVoice ? "voice" : "text");
  const [phase, setPhase] = useState("idle");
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
  const blueprint = useMemo(() => getLessonBlueprint(lesson), [lesson]);
  const builders = useMemo(() => buildSentenceBuilderItems(lesson), [lesson]);

  const [step, setStep] = useState("blueprint"); // blueprint | build | produce | roleplay | summary

  // Étape 2a : Construction de phrase par briques (assemblage actif + piège à écarter)
  const [bIdx, setBIdx] = useState(0);
  const [pickedTiles, setPickedTiles] = useState([]);
  const [bChecked, setBChecked] = useState(null); // { ok: boolean }
  const [bCorrectCount, setBCorrectCount] = useState(0);
  const [buildPhaseDone, setBuildPhaseDone] = useState(false);

  // Étape 2b : 2 questions flash de repérage fin
  const [quizItems] = useState(() => lesson.exercises.slice(0, 2).map((ex) => shuffleExercise(ex)));
  const [qIdx, setQIdx] = useState(0);
  const [qPicked, setQPicked] = useState(null);
  const [qCorrect, setQCorrect] = useState(0);

  // Atelier adaptatif Gemini pré-chargé en tâche de fond
  const [workshop, setWorkshop] = useState(() => buildFallbackWorkshop(lesson, target.targetLevel));
  const [wsLoading, setWsLoading] = useState(false);

  // Étape 3 : Production orale guidée à ton niveau
  const [pIdx, setPIdx] = useState(0);
  const [pSaid, setPSaid] = useState("");
  const [pEval, setPEval] = useState(null);
  const [pJudging, setPJudging] = useState(false);
  const [prodScores, setProdScores] = useState([]);

  // Étape 4 : Dialogue spontané
  const [rpSaid, setRpSaid] = useState("");
  const [rpEval, setRpEval] = useState(null);
  const [rpJudging, setRpJudging] = useState(false);

  const [finalResult, setFinalResult] = useState(null);

  useEffect(() => () => cancelSpeech(), []);

  useEffect(() => {
    setWorkshop(buildFallbackWorkshop(lesson, target.targetLevel));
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

  useEffect(() => {
    if (step === "roleplay" && workshop.roleplay && canSpeak()) {
      speak(workshop.roleplay.coachQuestionEn, { voiceURI: settings.voiceURI, rate: settings.speechRate });
    }
  }, [step]);

  const stepIndex = STEPS.findIndex((s) => s.id === step);

  /* ---- Étape 2a : Assembleur de phrase ---- */
  const curBuilder = builders[bIdx];

  function toggleTile(tile) {
    if (bChecked) return;
    if (pickedTiles.some((t) => t.id === tile.id)) {
      setPickedTiles((prev) => prev.filter((t) => t.id !== tile.id));
    } else {
      setPickedTiles((prev) => [...prev, tile]);
    }
  }

  function checkBuiltSentence() {
    if (!curBuilder || bChecked) return;
    const built = pickedTiles.map((t) => t.text).join(" ").trim().toLowerCase();
    const expected = curBuilder.expectedChunks.join(" ").trim().toLowerCase();
    const ok = built === expected;
    if (ok) {
      setBCorrectCount((c) => c + 1);
      if (canSpeak()) speak(curBuilder.targetSentence, { voiceURI: settings.voiceURI, rate: settings.speechRate });
    }
    setBChecked({ ok });
  }

  function nextBuilder() {
    setPickedTiles([]);
    setBChecked(null);
    if (bIdx + 1 >= builders.length) {
      setBuildPhaseDone(true);
    } else {
      setBIdx((x) => x + 1);
    }
  }

  /* ---- Étape 2b : Repérage flash ---- */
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

  /* ---- Étape 3 : Production orale guidée ---- */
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
    setProdScores((prev) => [...prev, sc]);
    setPSaid("");
    setPEval(null);
    if (pIdx + 1 >= workshop.prompts.length) {
      setStep("roleplay");
    } else {
      setPIdx((x) => x + 1);
    }
  }

  /* ---- Étape 4 : Dialogue spontané ---- */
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
    const builderPct = builders.length ? Math.round((bCorrectCount / builders.length) * 100) : 100;
    const quizPct = quizItems.length ? Math.round((qCorrect / quizItems.length) * 100) : 100;
    const rpScore = rpEval ? rpEval.score : null;
    const summary = computeCourseScore({
      quizPct,
      builderPct,
      productionScores: prodScores,
      roleplayScore: rpScore,
    });
    setFinalResult(summary);
    setStep("summary");
    onComplete(summary.totalPct, target);
  }

  const patterns = lesson.patterns || [];

  return (
    <div className="ag-card ag-course">
      <div className="ag-row between">
        <button className="ag-btn ghost sm" onClick={onBack}>
          {unit ? `Unité : ${unit.title}` : "Parcours"}
        </button>
        <span className="ag-pill">
          {target.fromDiagnostic ? `Adapté ${target.targetLevel}` : `Cible ${target.targetLevel}`}
        </span>
      </div>

      <div style={{ marginTop: 14 }}>
        <div className="ag-kicker">
          {target.fromDiagnostic
            ? `Ton niveau mesuré : ${target.measuredLevel} · Cours calibré en ${target.targetLevel}`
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

      {/* ================= ÉTAPE 1 : LA MÉCANIQUE STRUCTURÉE ================= */}
      {step === "blueprint" && (
        <div style={{ marginTop: 14 }}>
          <p className="ag-p" style={{ marginBottom: 12 }}>{lesson.introFr}</p>

          {/* Formule visuelle mémorisable d'un coup d'œil */}
          <div className="ag-formula-box">
            <div className="ag-kicker gold">La formule à ancrer</div>
            <div className="ag-formula-chain">
              {blueprint.formula.map((part, idx) => (
                <React.Fragment key={idx}>
                  <span className="ag-formula-pill">{part}</span>
                  {idx < blueprint.formula.length - 1 ? <span className="ag-formula-arrow">→</span> : null}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Les 3 piliers structurants de la règle */}
          <div style={{ marginTop: 14 }}>
            <div className="ag-kicker">Les 3 repères essentiels</div>
            {blueprint.pillars.map((pil, idx) => (
              <div className="ag-pillar" key={idx}>
                <div className="ag-row between">
                  <b>{idx + 1}. {pil.label}</b>
                  {canSpeak() && pil.ex ? (
                    <button
                      className="ag-btn ghost sm"
                      onClick={() => speak(pil.ex, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                    >
                      Écouter
                    </button>
                  ) : null}
                </div>
                <p className="ag-note" style={{ marginTop: 3 }}>{pil.rule}</p>
                {pil.ex ? <div className="ag-pillar-ex">{pil.ex}</div> : null}
              </div>
            ))}
          </div>

          {/* Contraste Français -> Anglais */}
          <div className="ag-obj" style={{ marginTop: 12 }}>
            <div className="ag-kicker gold">Le réflexe professionnel</div>
            <p className="ag-note ink" style={{ marginTop: 4 }}>{blueprint.proTipFr}</p>
          </div>

          {/* Comparaison Calque vs Anglais naturel */}
          <details className="ag-obj" style={{ marginBottom: 0 }}>
            <summary style={{ cursor: "pointer", fontSize: 12.5, fontWeight: 500 }}>
              Voir les {patterns.length} erreurs classiques à éliminer
            </summary>
            <div style={{ marginTop: 8 }}>
              {patterns.map((p, idx) => (
                <div className="ag-item" key={idx} style={{ padding: "8px 0" }}>
                  <div className="ag-item-main">
                    <div className="wrong" style={{ fontSize: 13 }}>{p.wrong}</div>
                    <div className="right" style={{ fontSize: 15, fontWeight: 500, marginTop: 2 }}>{p.right}</div>
                    <p className="ag-note" style={{ fontSize: 12, marginTop: 2 }}>{p.noteFr}</p>
                  </div>
                  {canSpeak() ? (
                    <button
                      className="ag-btn ghost sm"
                      onClick={() => speak(p.right, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                    >
                      Écouter
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </details>

          <button className="ag-btn wide" style={{ marginTop: 16 }} onClick={() => setStep("build")}>
            Étape 2 : Assembler la structure
          </button>
        </div>
      )}

      {/* ================= ÉTAPE 2 : CONSTRUIRE LA PHRASE (ACTIF) ================= */}
      {step === "build" && (
        <div style={{ marginTop: 14 }}>
          {!buildPhaseDone && curBuilder ? (
            <div>
              <div className="ag-tag">
                Construction {bIdx + 1} / {builders.length} · Écarte le mot piège s'il y en a un
              </div>
              <p className="ag-note ink" style={{ marginTop: 8 }}>
                Corrige ce calque francophone en assemblant les blocs dans le bon ordre :
              </p>
              <div className="ag-pair" style={{ marginTop: 8 }}>
                <div className="tag">Calque à corriger</div>
                <div className="was" style={{ fontSize: 16 }}>{curBuilder.wrongHint}</div>
              </div>

              {/* Zone d'assemblage */}
              <div className="ag-builder-slot" aria-label="Phrase assemblée">
                {pickedTiles.length === 0 ? (
                  <span className="ag-note">Touche les blocs ci-dessous dans l'ordre...</span>
                ) : (
                  pickedTiles.map((t) => (
                    <button
                      key={t.id}
                      className="ag-tile on"
                      disabled={Boolean(bChecked)}
                      onClick={() => toggleTile(t)}
                    >
                      {t.text}
                    </button>
                  ))
                )}
              </div>

              {/* Banque de briques */}
              <div className="ag-builder-bank">
                {curBuilder.tiles.map((t) => {
                  const used = pickedTiles.some((p) => p.id === t.id);
                  return (
                    <button
                      key={t.id}
                      className={`ag-tile${used ? " used" : ""}`}
                      disabled={used || Boolean(bChecked)}
                      onClick={() => toggleTile(t)}
                    >
                      {t.text}
                    </button>
                  );
                })}
              </div>

              {!bChecked ? (
                <div className="ag-row" style={{ marginTop: 14 }}>
                  <button
                    className="ag-btn"
                    disabled={pickedTiles.length === 0}
                    onClick={checkBuiltSentence}
                  >
                    Vérifier l'ordre
                  </button>
                  {pickedTiles.length > 0 ? (
                    <button className="ag-btn ghost sm" onClick={() => setPickedTiles([])}>
                      Effacer
                    </button>
                  ) : null}
                </div>
              ) : (
                <div style={{ marginTop: 12 }}>
                  <div className={bChecked.ok ? "ag-ok" : "ag-alert"} style={{ marginBottom: 10 }}>
                    {bChecked.ok ? "Ordre parfait. " : `Ordre attendu : « ${curBuilder.targetSentence} ». `}
                    {curBuilder.noteFr}
                  </div>
                  <div className="ag-row">
                    {canSpeak() ? (
                      <button
                        className="ag-btn ghost sm"
                        onClick={() => speak(curBuilder.targetSentence, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                      >
                        Écouter
                      </button>
                    ) : null}
                    <button className="ag-btn" onClick={nextBuilder}>
                      Continuer
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="ag-tag">
                Vérification réflexe {qIdx + 1} / {quizItems.length}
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
                    {qPicked === quizItems[qIdx].answer ? "Exact. " : "Attention au piège. "}
                    {quizItems[qIdx].why}
                  </p>
                  <div className="ag-row">
                    <button className="ag-btn" onClick={nextQuiz}>
                      {qIdx + 1 >= quizItems.length ? `Étape 3 : Parler à ton niveau (${workshop.targetLevel})` : "Suivante"}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= ÉTAPE 3 : PARLER À TON NIVEAU ================= */}
      {step === "produce" && (
        <div style={{ marginTop: 14 }}>
          {wsLoading ? (
            <p className="ag-note ink">Calibrage des situations sur ton niveau {target.targetLevel}...</p>
          ) : null}

          {workshop.nuanceFr && pIdx === 0 ? (
            <div className="ag-obj" style={{ marginBottom: 12 }}>
              <div className="ag-kicker gold">
                Exigence niveau {workshop.targetLevel} {workshop.source === "gemini" ? "· généré pour toi" : ""}
              </div>
              <p className="ag-note ink" style={{ marginTop: 4 }}>{workshop.nuanceFr}</p>
            </div>
          ) : null}

          {(() => {
            const prompt = workshop.prompts[pIdx] || workshop.prompts[0];
            return (
              <div>
                <span className="ag-tag">
                  Production {pIdx + 1} / {workshop.prompts.length} · {prompt.situationFr}
                </span>
                <div className="ag-cue" style={{ fontSize: 22, marginTop: 8 }}>
                  {prompt.cueFr}
                </div>
                {blueprint.anchors && blueprint.anchors.length ? (
                  <p className="ag-note">
                    Repères utiles : <b>{blueprint.anchors.join(" · ")}</b>
                  </p>
                ) : null}

                {!pEval ? (
                  pJudging ? (
                    <p className="ag-note ink" style={{ marginTop: 12 }}>Analyse de ta phrase...</p>
                  ) : (
                    <VoiceOrTextCapture
                      key={`prod_${pIdx}`}
                      settings={settings}
                      disabled={pJudging}
                      placeholder="Exprime cette idée en anglais..."
                      onSubmit={submitProduction}
                    />
                  )
                ) : (
                  <div style={{ marginTop: 12 }}>
                    <div className="ag-pair">
                      <div className="ag-row between">
                        <span className="tag">Ta production</span>
                        <span className="ag-pill">{pEval.passed ? "Maîtrisé" : "À reprendre"} · {pEval.score} %</span>
                      </div>
                      <div className={`was${pEval.passed ? " plain" : ""}`} style={{ marginTop: 4 }}>
                        {pSaid}
                      </div>
                      <div className="tag" style={{ marginTop: 10 }}>Anglais naturel ({workshop.targetLevel})</div>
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
                        <button
                          className="ag-btn ghost sm"
                          onClick={() => {
                            setPSaid("");
                            setPEval(null);
                          }}
                        >
                          Redire la phrase
                        </button>
                      ) : null}
                      <button className="ag-btn" onClick={nextProduction}>
                        {pIdx + 1 >= workshop.prompts.length ? "Étape 4 : Dialogue en situation" : "Situation suivante"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* ================= ÉTAPE 4 : DIALOGUE SPONTANÉ ================= */}
      {step === "roleplay" && workshop.roleplay && (
        <div style={{ marginTop: 14 }}>
          <div className="ag-kicker gold">Dialogue réel · {workshop.roleplay.contextFr}</div>
          <div className="ag-pair" style={{ marginTop: 10 }}>
            <div className="ag-row between">
              <span className="tag">Ton collègue te demande</span>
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
                Structure à placer : <b>{workshop.roleplay.hintFr}</b>
              </p>
            ) : null}
          </div>

          {!rpEval ? (
            rpJudging ? (
              <p className="ag-note ink" style={{ marginTop: 12 }}>Évaluation de ta réplique...</p>
            ) : (
              <VoiceOrTextCapture
                key="rp_turn"
                settings={settings}
                disabled={rpJudging}
                placeholder="Réponds naturellement en anglais..."
                onSubmit={submitRoleplay}
              />
            )
          ) : (
            <div style={{ marginTop: 12 }}>
              <div className="ag-pair">
                <div className="ag-row between">
                  <span className="tag">Ta réplique</span>
                  <span className="ag-pill">{rpEval.score} %</span>
                </div>
                <div className={`was${rpEval.passed ? " plain" : ""}`} style={{ marginTop: 4 }}>{rpSaid}</div>
                <div className="tag" style={{ marginTop: 10 }}>Réponse idiomatique</div>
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
                  Valider ce cours
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= BILAN DU COURS ================= */}
      {step === "summary" && finalResult && (
        <div style={{ marginTop: 16 }}>
          <div className="ag-kicker gold">
            {finalResult.validated ? "Cours validé" : "À consolider (80 % requis)"}
          </div>
          <div className="ag-big" style={{ marginTop: 4 }}>{finalResult.totalPct} %</div>
          <div className="ag-kpis" style={{ marginTop: 12 }}>
            <div className="ag-kpi">
              <b>{finalResult.foundationPct} %</b>
              <span>Structure</span>
            </div>
            <div className="ag-kpi">
              <b>{finalResult.productionPct} %</b>
              <span>Oral {workshop.targetLevel}</span>
            </div>
            <div className="ag-kpi">
              <b>{finalResult.roleplayPct} %</b>
              <span>Dialogue</span>
            </div>
          </div>
          <p className="ag-p" style={{ marginTop: 14 }}>
            {finalResult.validated
              ? `Structure acquise au niveau ${workshop.targetLevel}. Ton niveau continu est mis à jour.`
              : "La mécanique se met en place, mais la production orale demande encore un passage pour devenir réflexe."}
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
                Reprendre l'entraînement oral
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
