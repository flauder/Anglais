import React, { useState, useRef, useEffect } from "react";
import { similarity, wordDiff } from "../pedagogy.js";
import { canSpeak, speak, cancelSpeech, speechErrorMessage, canRecord, recordTurn, unlockAudio } from "../speech.js";
import { canCapture, captureOnce } from "../capture.js";
import { analyzePronunciation } from "../gemini.js";

/* Écouter une phrase modèle, la redire, voir les mots manqués. Répéter jusqu'à l'avoir en bouche. */
export default function Shadow({ target, settings, label = "Répète la version améliorée", onPronunciation }) {
  const [phase, setPhase] = useState("ready");
  const [said, setSaid] = useState("");
  const [tries, setTries] = useState([]);
  const [err, setErr] = useState("");
  const [pron, setPron] = useState(null);
  const [pronPhase, setPronPhase] = useState("idle");
  const ref = useRef(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (ref.current) ref.current.stop();
      cancelSpeech();
    };
  }, []);

  async function go() {
    setErr("");
    setSaid("");
    cancelSpeech();
    setPhase("listening");
    const c = captureOnce({ settings, onPartial: (t) => alive.current && setSaid(t), silenceMs: 2000, maxMs: 40000 });
    ref.current = c;
    const r = await c.promise;
    ref.current = null;
    if (!alive.current) return;
    if (r.error) {
      setErr(r.message || speechErrorMessage(r.error));
      setPhase("ready");
      return;
    }
    setSaid(r.transcript);
    setTries((t) => [...t, Math.round(similarity(r.transcript, target) * 100)]);
    setPhase("done");
  }

  /* Prononciation : enregistrement brut (pas de reconnaissance vocale), analysé par Gemini à l'écoute. */
  async function checkPronunciation() {
    setErr("");
    setPron(null);
    cancelSpeech();
    unlockAudio();
    setPronPhase("recording");
    const rec = recordTurn({ silenceMs: 1800, noSpeechMs: 10000, maxMs: 30000 });
    ref.current = rec;
    const got = await rec.promise;
    ref.current = null;
    if (!alive.current) return;
    if (got.error || !got.wavBase64) {
      setErr(got.error ? speechErrorMessage(got.error) : "Je n'ai rien entendu. Recommence, plus près du micro.");
      setPronPhase("idle");
      return;
    }
    setPronPhase("analyzing");
    try {
      const out = await analyzePronunciation({ apiKey: settings.apiKey, model: settings.model, wavBase64: got.wavBase64, target });
      if (!alive.current) return;
      setPron(out);
      if (onPronunciation) onPronunciation(out);
    } catch (e) {
      if (alive.current) setErr(e.message || "Analyse de prononciation impossible.");
    }
    if (alive.current) setPronPhase("idle");
  }

  const last = tries[tries.length - 1];
  const diff = phase === "done" ? wordDiff(target, said) : null;
  return (
    <div className="ag-shadow">
      <div className="ag-row between">
        <span className="ag-kicker">{label}</span>
        {tries.length ? <span className="ag-note">Essais : {tries.join(" %, ")} %</span> : null}
      </div>
      {err ? <div className="ag-alert">{err}</div> : null}
      {phase === "listening" ? <p className="ag-you" style={{ marginTop: 8 }}>{said || "Je t'écoute..."}</p> : null}
      {diff ? (
        <p className="ag-diff">
          {diff.map((w, i) => (
            <span key={i} className={w.ok ? "ok" : "miss"}>
              {w.word}{" "}
            </span>
          ))}
        </p>
      ) : null}
      {phase === "done" ? (
        <p className="ag-note">
          {last >= 85 ? "Très proche : refais-la une fois sans regarder, puis passe à la suite." : last >= 60 ? "Les mots soulignés t'ont échappé : réécoute et recommence." : "Réécoute phrase par phrase, puis recommence."}
        </p>
      ) : null}
      {pronPhase === "recording" ? <p className="ag-note" style={{ marginTop: 8 }}>Enregistrement : dis la phrase, à ton rythme.</p> : null}
      {pron ? (
        <div className="ag-pron">
          <div className="ag-row between" style={{ alignItems: "baseline" }}>
            <span className="ag-kicker">Prononciation, indicatif</span>
            <b className="sc">{pron.score}<span>/100</span></b>
          </div>
          <p className="ag-note ink" style={{ margin: "4px 0" }}>{pron.verdictFr}</p>
          {pron.words.map((w, k) => (
            <div className="ag-gap" key={k}>
              <div className="word">
                <b>{w.word}</b> <span>{w.issueFr}</span>
              </div>
              <div className="ex">{w.tipFr}</div>
            </div>
          ))}
          {pron.prosodyFr ? <p className="ag-note" style={{ marginTop: 6 }}>{pron.prosodyFr}</p> : null}
        </div>
      ) : null}
      <div className="ag-row" style={{ marginTop: 10, flexWrap: "wrap" }}>
        {canSpeak() ? (
          <button className="ag-btn ghost sm" onClick={() => speak(target, { voiceURI: settings.voiceURI, rate: settings.speechRate })} disabled={phase === "listening"}>
            Écouter
          </button>
        ) : null}
        {canRecord() && settings.apiKey ? (
          pronPhase === "recording" ? (
            <button className="ag-btn sm" onClick={() => ref.current && ref.current.stop()}>
              Fin de l'enregistrement
            </button>
          ) : (
            <button className="ag-btn ghost sm" onClick={checkPronunciation} disabled={phase === "listening" || pronPhase === "analyzing"}>
              {pronPhase === "analyzing" ? "Analyse..." : "Ma prononciation"}
            </button>
          )
        ) : null}
        {canCapture() ? (
          phase === "listening" ? (
            <button className="ag-btn sm" onClick={() => ref.current && ref.current.stop()}>
              J'ai fini
            </button>
          ) : (
            <button className="ag-btn sm" onClick={go}>
              {tries.length ? "Recommencer" : "Répéter à voix haute"}
            </button>
          )
        ) : null}
      </div>
    </div>
  );
}
