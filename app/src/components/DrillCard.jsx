/* Carte de drill oral/écrit avec support Push-to-Talk, fallback WAV Gemini et réécoute A/B. */

import React, { useEffect, useRef, useState } from "react";
import {
  getSpeechRecognitionCtor,
  hasMicCapture,
  hasSpeechSynthesis,
  playWavBase64,
  shouldUseWavFallback,
  speakText,
  speechErrorMessage,
  startSpeechRecognition,
  startWavRecorder,
  stopAudioPlayback,
  stopSpeaking,
  unlockAudio
} from "../lib/audio";
import { transcribeAudio } from "../lib/gemini";
import { similarityScore } from "../lib/srs";
import { Orb } from "./Icons";

export function DrillCard({ cue, target, note, settings, onJudge, onSkip, extra }) {
  const canWav = hasMicCapture() && !!(settings.apiKey && settings.apiKey.trim());
  const useWav = (shouldUseWavFallback() || !!settings.audioPronunciation) && canWav;
  const canSpeak = !!getSpeechRecognitionCtor() || useWav;

  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [textMode, setTextMode] = useState(!canSpeak);
  const [answer, setAnswer] = useState("");
  const [spoken, setSpoken] = useState("");
  const [lastWav, setLastWav] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(null);
  const [err, setErr] = useState("");

  const recRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    setListening(false);
    setTranscribing(false);
    setAnswer("");
    setSpoken("");
    setLastWav("");
    setRevealed(false);
    setScore(null);
    setErr("");
    return () => {
      recRef.current && recRef.current.stop();
      abortRef.current && abortRef.current.abort();
      stopSpeaking();
      stopAudioPlayback();
    };
  }, [cue, target]);

  function evaluate(text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    setSpoken(clean);
    setScore(similarityScore(target, clean));
    setRevealed(true);
  }

  async function startListen() {
    setErr("");
    setSpoken("");
    setLastWav("");
    setScore(null);
    setRevealed(false);

    if (useWav) {
      unlockAudio();
      const rec = startWavRecorder({
        silenceMs: Math.min(2000, settings.silenceMs || 2000),
        noSpeechMs: 10000,
        maxMs: 20000,
        pushToTalk: !!settings.pushToTalk
      });
      recRef.current = rec;
      setListening(true);
      const res = await rec.promise;
      recRef.current = null;
      setListening(false);
      if (res.error) {
        setErr(speechErrorMessage(res.error));
        setTextMode(true);
        return;
      }
      if (!res.wavBase64) return;
      setLastWav(res.wavBase64);
      setTranscribing(true);
      const ac = new AbortController();
      abortRef.current = ac;
      try {
        const transcript = await transcribeAudio({
          apiKey: settings.apiKey,
          model: settings.model,
          wavBase64: res.wavBase64,
          signal: ac.signal
        });
        if (transcript) evaluate(transcript);
        else setErr("Aucune parole détectée. Réessaie ou passe en mode écrit.");
      } catch (e) {
        if (e.message !== "Requête Gemini interrompue.") {
          setErr(e.message || "Transcription impossible.");
        }
      } finally {
        if (abortRef.current === ac) abortRef.current = null;
        setTranscribing(false);
      }
      return;
    }

    const rec = startSpeechRecognition({
      lang: settings.recognitionLang || "en-US",
      silenceMs: Math.min(1800, settings.silenceMs || 1800),
      noSpeechMs: 10000,
      maxMs: 18000,
      pushToTalk: !!settings.pushToTalk,
      onPartial: (t) => setSpoken(t)
    });
    recRef.current = rec;
    setListening(true);
    const res = await rec.promise;
    recRef.current = null;
    setListening(false);
    if (res.error) {
      setErr(speechErrorMessage(res.error));
      setTextMode(true);
      return;
    }
    if (res.transcript) evaluate(res.transcript);
  }

  function stopListen() {
    recRef.current && recRef.current.stop();
    abortRef.current && abortRef.current.abort();
  }

  const passed = score !== null && score >= 0.72;

  return (
    <div className="ag-card">
      <div className="ag-kicker gold">Dis-le en anglais</div>
      <div className="ag-cue">{cue}</div>
      {extra}
      {err ? <div className="ag-alert">{err}</div> : null}

      {!revealed && (
        <>
          {!textMode ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, margin: "12px 0" }}>
              <Orb
                small
                label={listening ? (settings.pushToTalk ? "Fini" : "Stop") : transcribing ? "..." : "Parler"}
                onClick={listening || transcribing ? stopListen : startListen}
                ariaLabel={listening ? "Arrêter l'écoute" : "Répondre à voix haute"}
              />
              <div className="ag-note">
                {transcribing
                  ? "Transcription en cours..."
                  : listening
                    ? settings.pushToTalk
                      ? "Parle puis appuie sur Fini"
                      : "Je t'écoute..."
                    : "Appuie pour parler"}
              </div>
              {spoken ? <div className="ag-you" style={{ textAlign: "center" }}>{spoken}</div> : null}
            </div>
          ) : (
            <div style={{ marginTop: 10 }}>
              <input
                className="ag-input"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && answer.trim()) evaluate(answer);
                }}
                placeholder="Ta réponse en anglais..."
              />
              <div className="ag-row" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="ag-btn wide"
                  disabled={!answer.trim()}
                  onClick={() => evaluate(answer)}
                >
                  Vérifier
                </button>
              </div>
            </div>
          )}

          <div className="ag-row between" style={{ marginTop: 12 }}>
            {canSpeak && (
              <button
                type="button"
                className="ag-btn ghost sm"
                onClick={() => setTextMode((v) => !v)}
              >
                {textMode ? "Passer à la voix" : "Écrire plutôt"}
              </button>
            )}
            <button type="button" className="ag-btn ghost sm" onClick={() => setRevealed(true)}>
              Voir la réponse
            </button>
            {onSkip && (
              <button type="button" className="ag-btn ghost sm" onClick={onSkip}>
                Passer
              </button>
            )}
          </div>
        </>
      )}

      {revealed && (
        <div style={{ marginTop: 12 }}>
          {spoken && (
            <div className="ag-box" style={{ marginBottom: 10 }}>
              <div className="ag-box-title">{passed ? "Bien dit" : "Ta réponse"}</div>
              <div className="ag-note ink">
                {spoken}
                {score !== null ? ` (${Math.round(score * 100)} %)` : ""}
              </div>
            </div>
          )}

          <div className="ag-box">
            <div className="ag-box-title ok">Version naturelle</div>
            <div className="ag-note ink" style={{ fontSize: 16 }}>
              {target}
            </div>
            {note ? (
              <div className="ag-note" style={{ marginTop: 6 }}>
                {note}
              </div>
            ) : null}
            <div className="ag-ab">
              {hasSpeechSynthesis() && (
                <>
                  <button
                    type="button"
                    className="ag-btn ghost sm"
                    onClick={() => speakText(target, { voiceURI: settings.voiceURI, rate: settings.speechRate })}
                  >
                    Écouter
                  </button>
                  <button
                    type="button"
                    className="ag-btn ghost sm"
                    onClick={() => speakText(target, { voiceURI: settings.voiceURI, rate: 0.78 })}
                  >
                    Lentement (0,8×)
                  </button>
                </>
              )}
              {lastWav && (
                <button
                  type="button"
                  className="ag-btn ghost sm"
                  onClick={() => playWavBase64(lastWav)}
                >
                  Réécouter ma prise
                </button>
              )}
            </div>
          </div>

          <div className="ag-row" style={{ marginTop: 14 }}>
            <button type="button" className="ag-btn ghost" style={{ flex: 1 }} onClick={() => onJudge(false)}>
              À revoir demain
            </button>
            <button type="button" className="ag-btn good" style={{ flex: 1 }} onClick={() => onJudge(true)}>
              Acquis
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
