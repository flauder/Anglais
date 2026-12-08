import React, { useState, useRef, useEffect } from "react";
import { similarity, wordDiff } from "../pedagogy.js";
import { canSpeak, speak, cancelSpeech, speechErrorMessage } from "../speech.js";
import { canCapture, captureOnce } from "../capture.js";

/* Écouter une phrase modèle, la redire, voir les mots manqués. Répéter jusqu'à l'avoir en bouche. */
export default function Shadow({ target, settings, label = "Répète la version améliorée" }) {
  const [phase, setPhase] = useState("ready");
  const [said, setSaid] = useState("");
  const [tries, setTries] = useState([]);
  const [err, setErr] = useState("");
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
      <div className="ag-row" style={{ marginTop: 10 }}>
        {canSpeak() ? (
          <button className="ag-btn ghost sm" onClick={() => speak(target, { voiceURI: settings.voiceURI, rate: settings.speechRate })} disabled={phase === "listening"}>
            Écouter
          </button>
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
