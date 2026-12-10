import React, { useState, useEffect, useRef } from "react";
import { COACH_PERSONAS } from "../pedagogy.js";
import { buildCoachSystem, nextConversationTurn, helpMeSayInEnglish, transcribeWav } from "../gemini.js";
import {
  getSR,
  canRecord,
  needsRecorder,
  canSpeak,
  speak,
  cancelSpeech,
  listen,
  recordTurn,
  unlockAudio,
  speechErrorMessage,
} from "../speech.js";
import { buildWeaknessProfile, coachFocus } from "../weakness.js";

const OPENING_TRIGGER = "Start the conversation naturally with your opening question.";

export default function InteractiveConversation({
  topic,
  cfg,
  state,
  today,
  onCancel,
  onFinishReport,
}) {
  const settings = state.settings || {};
  const useRecorder = needsRecorder();
  const hasVoice = Boolean(getSR()) || canRecord();
  const speechOut = canSpeak();

  const [messages, setMessages] = useState([]); // { id, role: 'coach'|'user', text, recastEn?, recastNoteFr?, durationMs?, latencyMs? }
  const [starters, setStarters] = useState(topic.structures || []);
  const [phase, setPhase] = useState("thinking"); // thinking | speaking | ready | listening | transcribing
  const [inputMode, setInputMode] = useState(hasVoice ? "voice" : "text");
  const [partial, setPartial] = useState("");
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState("");

  // Panneau « Aide-moi à le dire »
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpQuery, setHelpQuery] = useState("");
  const [helpLoading, setHelpLoading] = useState(false);
  const [helpResult, setHelpResult] = useState(null);

  const historyRef = useRef([{ role: "user", text: OPENING_TRIGGER }]);
  const listenerRef = useRef(null);
  const abortRef = useRef(null);
  const aliveRef = useRef(true);
  const endRef = useRef(null);

  const persona = COACH_PERSONAS.find((p) => p.id === settings.personaId) || COACH_PERSONAS[0];
  const weak = buildWeaknessProfile({
    sessions: state.sessions,
    errors: state.errors,
    vocabCards: state.profile.vocabCards || [],
    pronunciation: state.profile.pronunciation || [],
  });
  const targets = state.errors
    .filter((e) => e.status === "to_verify_live")
    .slice(0, 5)
    .map((e) => ({ id: e.id, ruleKey: e.ruleKey || e.category, correctText: e.correctText, faultyText: e.faultyText }));
  const vocabTargets = (state.profile.vocabCards || [])
    .filter((v) => v.status === "to_verify_live")
    .slice(0, 5)
    .map((v) => ({ id: v.id, word: v.word, meaningFr: v.meaningFr }));

  const coachSystem = buildCoachSystem({
    persona,
    correctionMode: "deferred",
    theme: cfg.theme,
    module: cfg.module,
    level: cfg.measuredLevel,
    targets,
    vocab: vocabTargets,
    focus: coachFocus(weak),
    challenge: cfg.targetLevel,
  });

  useEffect(() => {
    aliveRef.current = true;
    // Premier tour du coach dès l'ouverture
    requestCoachReply();
    return () => {
      aliveRef.current = false;
      if (abortRef.current) abortRef.current.abort();
      if (listenerRef.current) listenerRef.current.stop();
      cancelSpeech();
    };
  }, []);

  useEffect(() => {
    if (endRef.current && endRef.current.scrollIntoView) {
      endRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, phase, helpResult]);

  async function speakCoachLine(text, slow = false) {
    if (!speechOut || !text) return;
    setPhase("speaking");
    const baseRate = settings.speechRate || 0.95;
    const rate = slow ? Math.max(0.68, baseRate - 0.2) : cfg.band === "foundation" ? Math.min(0.9, baseRate) : baseRate;
    await speak(text, { voiceURI: settings.voiceURI, rate });
    if (aliveRef.current) setPhase((p) => (p === "speaking" ? "ready" : p));
  }

  async function requestCoachReply() {
    setErr("");
    setPhase("thinking");
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const turn = await nextConversationTurn({
        apiKey: settings.apiKey,
        model: settings.model,
        coachSystem,
        history: historyRef.current,
        targetLevel: cfg.targetLevel,
        signal: ctrl.signal,
      });
      if (!aliveRef.current) return;

      // Attache la reformulation naturelle discrète au dernier message de l'utilisateur s'il y en a une
      setMessages((prev) => {
        const copy = [...prev];
        if (turn.recastEn) {
          for (let i = copy.length - 1; i >= 0; i--) {
            if (copy[i].role === "user") {
              copy[i] = { ...copy[i], recastEn: turn.recastEn, recastNoteFr: turn.recastNoteFr };
              break;
            }
          }
        }
        copy.push({
          id: `c_${Date.now()}`,
          role: "coach",
          text: turn.replyEn,
        });
        return copy;
      });

      historyRef.current = [...historyRef.current, { role: "model", text: turn.replyEn }];
      if (turn.followUpIdeasEn && turn.followUpIdeasEn.length) {
        setStarters(turn.followUpIdeasEn);
      }
      setHelpResult(null);
      setHelpOpen(false);
      await speakCoachLine(turn.replyEn, false);
      if (aliveRef.current) setPhase("ready");
    } catch (e) {
      if (!aliveRef.current) return;
      setErr(e.message || "Le coach n'a pas pu répondre. Réessaie.");
      setPhase("ready");
    } finally {
      if (abortRef.current === ctrl) abortRef.current = null;
    }
  }

  function sendUserTurn(text, meta = {}) {
    const clean = String(text || "").trim();
    if (!clean) return;
    cancelSpeech();
    const userMsg = {
      id: `u_${Date.now()}`,
      role: "user",
      text: clean,
      durationMs: meta.durationMs || 0,
      latencyMs: meta.latencyMs ?? null,
    };
    setMessages((prev) => [...prev, userMsg]);
    historyRef.current = [...historyRef.current, { role: "user", text: clean }];
    setTyped("");
    setPartial("");
    requestCoachReply();
  }

  async function startVoiceTurn() {
    if (phase === "thinking" || phase === "transcribing") return;
    if (useRecorder) unlockAudio();
    cancelSpeech();
    setErr("");
    setPartial("");
    setPhase("listening");
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(20);

    // Silence confortable (4,5 s) pour laisser réfléchir sans couper au milieu d'une phrase
    const comfortableSilence = Math.max(4500, Number(settings.silenceMs) || 2400);

    if (useRecorder) {
      const rec = recordTurn({ silenceMs: comfortableSilence, noSpeechMs: 18000, maxMs: 75000 });
      listenerRef.current = rec;
      const got = await rec.promise;
      listenerRef.current = null;
      if (!aliveRef.current) return;
      if (got.error) {
        setErr(speechErrorMessage(got.error));
        setInputMode("text");
        setPhase("ready");
        return;
      }
      if (!got.wavBase64) {
        setPhase("ready");
        return;
      }
      setPhase("transcribing");
      try {
        const txt = await transcribeWav({ apiKey: settings.apiKey, model: settings.model, wavBase64: got.wavBase64 });
        if (!aliveRef.current) return;
        if (txt && txt.trim()) {
          sendUserTurn(txt.trim(), { durationMs: got.durationMs, latencyMs: got.latencyMs });
        } else {
          setErr("Je n'ai rien entendu. Réessaie en parlant près du micro.");
          setPhase("ready");
        }
      } catch (e) {
        if (!aliveRef.current) return;
        setErr(e.message || "Transcription impossible.");
        setPhase("ready");
      }
      return;
    }

    const l = listen({
      lang: settings.recognitionLang || "en-US",
      silenceMs: comfortableSilence,
      noSpeechMs: 18000,
      maxMs: 75000,
      onPartial: (t) => aliveRef.current && setPartial(t),
    });
    listenerRef.current = l;
    const r = await l.promise;
    listenerRef.current = null;
    if (!aliveRef.current) return;
    if (r.error) {
      setErr(speechErrorMessage(r.error));
      setInputMode("text");
      setPhase("ready");
      return;
    }
    if (r.transcript && r.transcript.trim()) {
      sendUserTurn(r.transcript.trim(), { durationMs: r.durationMs, latencyMs: r.latencyMs });
    } else {
      setPhase("ready");
    }
  }

  function finishVoiceTurn() {
    if (listenerRef.current) listenerRef.current.stop();
  }

  async function askHelp(customIdea = null) {
    const lastCoach = [...messages].reverse().find((m) => m.role === "coach");
    if (!lastCoach) return;
    setHelpLoading(true);
    setErr("");
    try {
      const res = await helpMeSayInEnglish({
        apiKey: settings.apiKey,
        model: settings.model,
        coachQuestionEn: lastCoach.text,
        frenchOrIdea: customIdea !== null ? customIdea : helpQuery,
        targetLevel: cfg.targetLevel,
      });
      if (aliveRef.current) setHelpResult(res);
    } catch (e) {
      if (aliveRef.current) setErr(e.message || "Aide indisponible.");
    } finally {
      if (aliveRef.current) setHelpLoading(false);
    }
  }

  function concludeAndAnalyze() {
    cancelSpeech();
    if (listenerRef.current) listenerRef.current.stop();
    if (abortRef.current) abortRef.current.abort();

    // Construit les paires Coach -> Learner pour l'analyse de fin de discussion
    const userMsgs = messages.filter((m) => m.role === "user");
    if (!userMsgs.length) {
      onCancel();
      return;
    }
    const aiTurns = [];
    const utterances = [];
    let pendingCoach = "";
    for (const m of messages) {
      if (m.role === "coach") pendingCoach = m.text;
      else if (m.role === "user") {
        aiTurns.push(pendingCoach);
        utterances.push({
          transcript: m.text,
          durationMs: m.durationMs || 0,
          latencyMs: m.latencyMs ?? null,
        });
      }
    }
    onFinishReport({
      utterances,
      aiTurns,
      module: cfg.module,
      targets,
      vocab: vocabTargets,
      mode: cfg.theme.id,
    });
  }

  const userTurnCount = messages.filter((m) => m.role === "user").length;
  const lastCoachMsg = [...messages].reverse().find((m) => m.role === "coach");

  return (
    <div className="ag-chat">
      {/* En-tête de la discussion */}
      <div className="ag-row between" style={{ marginTop: 10 }}>
        <button
          className="ag-linkbtn"
          style={{ width: "auto", padding: 0 }}
          onClick={() => {
            if (userTurnCount === 0) onCancel();
            else concludeAndAnalyze();
          }}
        >
          {userTurnCount === 0 ? "Quitter" : "Terminer & bilan"}
        </button>
        <span className="ag-pill">
          {cfg.style.label} · {cfg.targetLevel}
        </span>
      </div>

      <div style={{ marginTop: 8, marginBottom: 10 }}>
        <div className="ag-kicker gold">Sujet adapté à ton niveau ({cfg.measuredLevel} → {cfg.targetLevel})</div>
        <h2 className="ag-h" style={{ marginTop: 2, marginBottom: 4 }}>{topic.title}</h2>
        {topic.vocab && topic.vocab.length ? (
          <div className="ag-chips" style={{ gap: 6, marginTop: 6 }}>
            {topic.vocab.map((w) => {
              const used = messages.some((m) => m.role === "user" && m.text.toLowerCase().includes(w.toLowerCase().replace(/^to\s+/, "")));
              return (
                <button
                  key={w}
                  type="button"
                  className="ag-chip"
                  data-on={used ? "1" : "0"}
                  style={{ minHeight: 28, padding: "3px 10px", fontSize: 11.5 }}
                  onClick={() => speechOut && speak(w, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                  title="Touche pour écouter"
                >
                  {used ? `✓ ${w}` : w}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {err ? <div className="ag-alert">{err}</div> : null}

      {/* Fil vivant de la conversation */}
      <div className="ag-chat-feed">
        {messages.map((m) =>
          m.role === "coach" ? (
            <div key={m.id} className="ag-bubble coach">
              <div className="ag-row between" style={{ marginBottom: 4 }}>
                <span className="ag-kicker gold">{persona.name || "Coach"}</span>
                {speechOut ? (
                  <div className="ag-row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="ag-mini"
                      onClick={() => speakCoachLine(m.text, false)}
                    >
                      Réécouter
                    </button>
                    <button
                      type="button"
                      className="ag-mini"
                      onClick={() => speakCoachLine(m.text, true)}
                    >
                      Lent
                    </button>
                  </div>
                ) : null}
              </div>
              <p className="ag-bubble-txt">{m.text}</p>
            </div>
          ) : (
            <div key={m.id} className="ag-bubble user">
              <span className="ag-kicker">Toi</span>
              <p className="ag-bubble-txt">{m.text}</p>
              {m.recastEn ? (
                <div className="ag-recast">
                  <div className="ag-row between">
                    <span className="tag">Plus naturel en {cfg.targetLevel}</span>
                    {speechOut ? (
                      <button
                        type="button"
                        className="ag-mini"
                        onClick={() => speak(m.recastEn, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                      >
                        Écouter
                      </button>
                    ) : null}
                  </div>
                  <div className="now">{m.recastEn}</div>
                  {m.recastNoteFr ? <div className="nt">{m.recastNoteFr}</div> : null}
                </div>
              ) : null}
            </div>
          )
        )}

        {phase === "thinking" ? (
          <div className="ag-bubble coach">
            <span className="ag-kicker gold">{persona.name || "Coach"}</span>
            <p className="ag-note ink" style={{ marginTop: 4 }}>Réfléchit à ta réponse...</p>
          </div>
        ) : null}

        {phase === "listening" ? (
          <div className="ag-bubble user live">
            <span className="ag-kicker gold">Micro ouvert · prends ton temps</span>
            <p className="ag-you" style={{ marginTop: 6, fontSize: 19 }}>
              {partial || "Parle librement en anglais..."}
              <span className="ag-caret" />
            </p>
          </div>
        ) : null}

        {phase === "transcribing" ? (
          <div className="ag-bubble user">
            <p className="ag-note ink">Transcription de ta voix...</p>
          </div>
        ) : null}

        <div ref={endRef} />
      </div>

      {/* Amorces d'interaction + bouton « Aide-moi à le dire » */}
      {phase !== "listening" && phase !== "thinking" && lastCoachMsg ? (
        <div className="ag-chat-assist">
          {starters.length ? (
            <div className="ag-chips" style={{ gap: 6, marginBottom: 8 }}>
              {starters.map((st, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="ag-chip"
                  style={{ minHeight: 30, padding: "4px 10px", fontSize: 12 }}
                  onClick={() => {
                    const cleanStarter = st.replace(/\.\.\.$/, "").trim() + " ";
                    if (inputMode === "text") {
                      setTyped(cleanStarter);
                    } else if (speechOut) {
                      speak(cleanStarter, { voiceURI: settings.voiceURI, rate: settings.speechRate });
                    }
                  }}
                >
                  {st}
                </button>
              ))}
            </div>
          ) : null}

          {!helpOpen ? (
            <div className="ag-row between">
              <button
                type="button"
                className="ag-btn ghost sm"
                onClick={() => {
                  setHelpOpen(true);
                  if (!helpResult) askHelp("");
                }}
              >
                Bloqué ? Aide-moi à répondre
              </button>
              {userTurnCount >= 2 ? (
                <button type="button" className="ag-btn ghost sm" onClick={concludeAndAnalyze}>
                  Voir mon compte rendu ({userTurnCount} rép.)
                </button>
              ) : null}
            </div>
          ) : (
            <div className="ag-card" style={{ marginTop: 6, marginBottom: 8, padding: 14 }}>
              <div className="ag-row between">
                <span className="ag-kicker gold">Comment le dire en anglais ({cfg.targetLevel})</span>
                <button type="button" className="ag-mini" onClick={() => setHelpOpen(false)}>
                  Fermer
                </button>
              </div>
              <div className="ag-row" style={{ marginTop: 8 }}>
                <input
                  className="ag-input"
                  style={{ flex: 1, minWidth: 150, padding: "9px 12px", fontSize: 14 }}
                  value={helpQuery}
                  placeholder="Écris ton idée en français (ex. ça prend trop de temps)..."
                  onChange={(e) => setHelpQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && helpQuery.trim() && askHelp(helpQuery)}
                />
                <button type="button" className="ag-btn sm" disabled={helpLoading} onClick={() => askHelp(helpQuery)}>
                  {helpLoading ? "..." : "Traduire"}
                </button>
              </div>
              {helpLoading && !helpResult ? (
                <p className="ag-note" style={{ marginTop: 8 }}>Préparation de 2 pistes adaptées à ton niveau...</p>
              ) : null}
              {helpResult ? (
                <div style={{ marginTop: 10 }}>
                  {helpResult.englishOptions.map((opt, idx) => (
                    <div key={idx} className="ag-pair" style={{ padding: "9px 12px", marginBottom: 6 }}>
                      <div className="ag-row between">
                        <span className="now" style={{ fontSize: 17 }}>{opt}</span>
                        {speechOut ? (
                          <button
                            type="button"
                            className="ag-mini"
                            onClick={() => speak(opt, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                          >
                            Écouter
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                  {helpResult.tipFr ? <p className="ag-note">{helpResult.tipFr}</p> : null}
                  <p className="ag-note" style={{ marginTop: 4 }}>Écoute la piste puis dis-la avec tes mots au micro !</p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {/* Barre de prise de parole pilotée par l'utilisateur */}
      <div className="ag-chat-bar">
        {inputMode === "voice" && hasVoice ? (
          phase === "listening" ? (
            <div className="ag-row">
              <button type="button" className="ag-btn stop wide" onClick={finishVoiceTurn}>
                Envoyer ma réponse vocale
              </button>
            </div>
          ) : (
            <div className="ag-row">
              <button
                type="button"
                className="ag-btn"
                style={{ flex: 1 }}
                disabled={phase === "thinking" || phase === "transcribing"}
                onClick={startVoiceTurn}
              >
                {phase === "speaking" ? "Couper & parler au micro" : "Parler au micro"}
              </button>
              <button
                type="button"
                className="ag-btn ghost sm"
                disabled={phase === "thinking"}
                onClick={() => setInputMode("text")}
              >
                Clavier
              </button>
            </div>
          )
        ) : (
          <div className="ag-row">
            <input
              className="ag-input"
              style={{ flex: 1 }}
              value={typed}
              disabled={phase === "thinking"}
              placeholder="Réponds en anglais..."
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && typed.trim() && sendUserTurn(typed)}
            />
            <button
              type="button"
              className="ag-btn"
              disabled={phase === "thinking" || !typed.trim()}
              onClick={() => sendUserTurn(typed)}
            >
              Envoyer
            </button>
            {hasVoice ? (
              <button type="button" className="ag-btn ghost sm" onClick={() => setInputMode("voice")}>
                Micro
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
