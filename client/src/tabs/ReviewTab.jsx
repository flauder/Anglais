import React, { useState, useRef, useEffect, useMemo } from "react";
import { markDay, bumpDay } from "../units.js";
import {
  INTERVALS,
  applySpacedReview,
  markActivity,
} from "../pedagogy.js";
import {
  getSR,
  canRecord,
  needsRecorder,
  canSpeak,
  speak,
  cancelSpeech,
  listen,
  recordTurn,
  speechErrorMessage,
} from "../speech.js";
import { transcribeWav, evaluateLessonTurn } from "../gemini.js";
import { buildUnifiedReviewQueue, gradeReviewAnswer } from "../adaptiveCourse.js";

/* ------------------------------------------------------------------ */
/* Séance de révision guidée unique : aucun choix, aucun filtre,       */
/* aucun bouton Passer ni auto-notation. L'algorithme ordonne les      */
/* cartes prioritaires et juge objectivement chaque réponse.           */
/* ------------------------------------------------------------------ */

export default function ReviewTab({ state, persist, today }) {
  const settings = state.settings || {};
  const hasKey = Boolean(String(settings.apiKey || "").trim());
  const useRecorder = needsRecorder();
  const hasVoice = Boolean(getSR()) || canRecord();

  const queue = useMemo(() => buildUnifiedReviewQueue(state, today, 15), [state, today]);
  const [initialTotal, setInitialTotal] = useState(() => queue.length);
  const [doneTodayCount, setDoneTodayCount] = useState(0);

  const [inputMode, setInputMode] = useState(hasVoice ? "voice" : "text");
  const [phase, setPhase] = useState("prompt"); // prompt | listening | judging | result
  const [partial, setPartial] = useState("");
  const [typed, setTyped] = useState("");
  const [said, setSaid] = useState("");
  const [verdict, setVerdict] = useState(null); // { passed, score, betterEn, feedbackFr }
  const [err, setErr] = useState("");

  const listenerRef = useRef(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    if (queue.length > initialTotal) setInitialTotal(queue.length);
  }, [queue.length, initialTotal]);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (listenerRef.current) listenerRef.current.stop();
      cancelSpeech();
    };
  }, []);

  const current = queue[0] || null;
  const pendingLive =
    state.errors.filter((e) => e.status === "to_verify_live").length +
    (state.profile.vocabCards || []).filter((v) => v.status === "to_verify_live").length;

  async function evaluateCard(answerText) {
    if (!current) return;
    setSaid(answerText);
    setPhase("judging");

    let res = null;
    if (hasKey && answerText.trim()) {
      try {
        const aiEval = await evaluateLessonTurn({
          apiKey: settings.apiKey,
          model: settings.model,
          lessonTitle: current.kicker,
          lessonRuleFr: current.noteFr || current.cueFr,
          targetLevel: state.profile.level || "B1",
          mode: "production",
          promptText: current.cueFr,
          referenceEn: current.targetEn,
          learnerEn: answerText,
        });
        // Si c'est une carte vocabulaire, on vérifie aussi que le mot clé cible a bien été employé
        if (current.kind === "vocab" && current.keyWord) {
          const local = gradeReviewAnswer(answerText, current);
          res = {
            passed: aiEval.passed && local.passed,
            score: Math.round((aiEval.score + local.score) / 2),
            betterEn: current.targetEn,
            feedbackFr: local.passed ? aiEval.feedbackFr : local.feedbackFr,
          };
        } else {
          res = {
            passed: aiEval.passed,
            score: aiEval.score,
            betterEn: aiEval.betterEn || current.targetEn,
            feedbackFr: aiEval.feedbackFr,
          };
        }
      } catch {
        res = null;
      }
    }

    if (!res) {
      const local = gradeReviewAnswer(answerText, current);
      res = {
        passed: local.passed,
        score: local.score,
        betterEn: current.targetEn,
        feedbackFr: local.feedbackFr,
      };
    }

    if (!aliveRef.current) return;
    setVerdict(res);
    setPhase("result");
    if (canSpeak()) {
      speak(res.betterEn || current.targetEn, { voiceURI: settings.voiceURI, rate: settings.speechRate });
    }
  }

  async function startVoice() {
    if (!current || phase !== "prompt") return;
    cancelSpeech();
    setErr("");
    setPartial("");
    setPhase("listening");

    if (useRecorder) {
      const rec = recordTurn({ silenceMs: settings.silenceMs || 1800, noSpeechMs: 9000, maxMs: 25000 });
      listenerRef.current = rec;
      const got = await rec.promise;
      listenerRef.current = null;
      if (!aliveRef.current) return;
      if (got.error) {
        setErr(speechErrorMessage(got.error));
        setInputMode("text");
        setPhase("prompt");
        return;
      }
      if (!got.wavBase64) {
        setPhase("prompt");
        return;
      }
      if (!hasKey) {
        setErr("Clé Gemini requise sur cet appareil pour transcrire le micro : réponds par écrit ou ajoute ta clé.");
        setInputMode("text");
        setPhase("prompt");
        return;
      }
      setPhase("judging");
      try {
        const txt = await transcribeWav({ apiKey: settings.apiKey, model: settings.model, wavBase64: got.wavBase64 });
        if (!aliveRef.current) return;
        await evaluateCard(txt || "");
      } catch (e) {
        if (!aliveRef.current) return;
        setErr(e.message || "Transcription impossible.");
        setPhase("prompt");
      }
      return;
    }

    const l = listen({
      lang: settings.recognitionLang || "en-US",
      silenceMs: settings.silenceMs || 1800,
      noSpeechMs: 9000,
      maxMs: 25000,
      onPartial: (t) => aliveRef.current && setPartial(t),
    });
    listenerRef.current = l;
    const r = await l.promise;
    listenerRef.current = null;
    if (!aliveRef.current) return;
    if (r.error) {
      setErr(speechErrorMessage(r.error));
      setInputMode("text");
      setPhase("prompt");
      return;
    }
    await evaluateCard(r.transcript || "");
  }

  function commitAndNext() {
    if (!current || !verdict) return;
    cancelSpeech();
    const ok = Boolean(verdict.passed);
    persist((prev) => {
      const baseProfile = bumpDay(
        markDay(markActivity(prev.profile, today), "review", today),
        today,
        { reviews: 1, reviewsOk: ok ? 1 : 0 }
      );
      if (current.kind === "grammar") {
        return {
          ...prev,
          profile: baseProfile,
          errors: prev.errors.map((it) => (it.id === current.cardId ? applySpacedReview(it, ok, today) : it)),
        };
      }
      return {
        ...prev,
        profile: {
          ...baseProfile,
          vocabCards: (prev.profile.vocabCards || []).map((it) =>
            it.id === current.cardId ? applySpacedReview(it, ok, today) : it
          ),
        },
      };
    });
    setDoneTodayCount((c) => c + 1);
    setSaid("");
    setTyped("");
    setPartial("");
    setVerdict(null);
    setErr("");
    setPhase("prompt");
  }

  /* ---- Séance du jour terminée ---- */
  if (!current) {
    return (
      <div className="ag-card">
        <div className="ag-kicker gold">Révision espacée</div>
        <h2 className="ag-h" style={{ marginTop: 6 }}>
          Tes révisions du jour sont terminées
        </h2>
        <p className="ag-p" style={{ marginBottom: 10 }}>
          L'algorithme a programmé tes prochaines cartes aux bons intervalles (1, 3, 7 puis 16 jours) pour ancrer tes réflexes sans surcharge.
        </p>
        {pendingLive > 0 ? (
          <div className="ag-ok" style={{ marginBottom: 0 }}>
            {pendingLive} élément{pendingLive > 1 ? "s" : ""} validé{pendingLive > 1 ? "s" : ""} attend{pendingLive > 1 ? "ent" : ""} maintenant d'être placé{pendingLive > 1 ? "s" : ""} spontanément dans une conversation orale.
          </div>
        ) : null}
      </div>
    );
  }

  const totalSession = Math.max(initialTotal, doneTodayCount + queue.length);
  const currentPos = Math.min(totalSession, doneTodayCount + 1);

  return (
    <div className="ag-card">
      <div className="ag-row between">
        <span className="ag-kicker gold">{current.kicker}</span>
        <span className="ag-note">
          Carte {currentPos} / {totalSession} · palier {current.step + 1}/{INTERVALS.length}
        </span>
      </div>

      <div className="ag-bar gold" style={{ marginTop: 10 }}>
        <i style={{ width: `${Math.round(((currentPos - 1) / Math.max(1, totalSession)) * 100)}%` }} />
      </div>

      <div className="ag-cue" style={{ marginTop: 16 }}>
        {current.cueFr}
      </div>

      {current.kind === "vocab" ? (
        <p className="ag-note">
          Exprime cette phrase en anglais en utilisant l'expression cible.
        </p>
      ) : (
        <p className="ag-note">
          Produis la phrase complète en anglais naturel, sans calque.
        </p>
      )}

      {err ? <div className="ag-alert" style={{ marginTop: 10 }}>{err}</div> : null}

      {phase === "prompt" && (
        <div style={{ marginTop: 14 }}>
          {inputMode === "voice" && hasVoice ? (
            <div className="ag-row">
              <button className="ag-btn" onClick={startVoice}>
                Répondre à voix haute
              </button>
              <button className="ag-btn ghost sm" onClick={() => setInputMode("text")}>
                Répondre par écrit
              </button>
            </div>
          ) : (
            <div>
              <input
                className="ag-input"
                value={typed}
                placeholder="Ta phrase en anglais..."
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && typed.trim() && evaluateCard(typed.trim())}
              />
              <div className="ag-row" style={{ marginTop: 10 }}>
                <button className="ag-btn" disabled={!typed.trim()} onClick={() => evaluateCard(typed.trim())}>
                  Valider
                </button>
                {hasVoice ? (
                  <button className="ag-btn ghost sm" onClick={() => setInputMode("voice")}>
                    Passer à la voix
                  </button>
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}

      {phase === "listening" && (
        <div className="ag-obj" style={{ marginTop: 14 }}>
          <div className="ag-kicker gold">Micro ouvert</div>
          <p className="ag-you" style={{ marginTop: 6, fontSize: 20 }}>
            {partial || "J'écoute..."}
            <span className="ag-caret" />
          </p>
          <div className="ag-row" style={{ marginTop: 10 }}>
            <button className="ag-btn sm" onClick={() => listenerRef.current && listenerRef.current.stop()}>
              J'ai terminé
            </button>
          </div>
        </div>
      )}

      {phase === "judging" && (
        <p className="ag-note ink" style={{ marginTop: 14 }}>
          Vérification de ta réponse...
        </p>
      )}

      {phase === "result" && verdict && (
        <div style={{ marginTop: 14 }}>
          <div className="ag-pair">
            <div className="ag-row between">
              <span className="tag">Ta réponse</span>
              <span className="ag-pill">
                {verdict.passed ? `Validé · +${INTERVALS[Math.min(INTERVALS.length - 1, current.step)]} j` : "À revoir demain"}
              </span>
            </div>
            <div className={`was${verdict.passed ? " plain" : ""}`} style={{ marginTop: 4 }}>
              {said || "Aucune réponse"}
            </div>
            <div className="tag" style={{ marginTop: 10 }}>Formulation attendue</div>
            <div className="now big">{verdict.betterEn}</div>
            <p className="ag-note ink" style={{ marginTop: 6 }}>{verdict.feedbackFr}</p>
            {current.noteFr ? <p className="ag-note" style={{ marginTop: 4 }}>{current.noteFr}</p> : null}
          </div>

          <div className="ag-row" style={{ marginTop: 12 }}>
            {canSpeak() ? (
              <button
                className="ag-btn ghost sm"
                onClick={() => speak(verdict.betterEn, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
              >
                Réécouter
              </button>
            ) : null}
            {!verdict.passed ? (
              <button
                className="ag-btn ghost sm"
                onClick={() => {
                  setVerdict(null);
                  setSaid("");
                  setTyped("");
                  setPhase("prompt");
                }}
              >
                Redire tout de suite
              </button>
            ) : null}
            <button className="ag-btn" onClick={commitAndNext}>
              {queue.length <= 1 ? "Terminer la révision" : "Carte suivante"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
