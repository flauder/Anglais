import React, { useState, useRef, useEffect } from "react";
import { getSR, listen, needsRecorder, recordTurn, unlockAudio, speechErrorMessage, cancelSpeech } from "../speech.js";
import { transcribeWav, quickFeedback } from "../gemini.js";
import { computeSpeechMetrics } from "../metrics.js";
import { ROUNDS, FLUENCY_TOPICS, roundGain } from "../fluency.js";

export { fluencyModule } from "../fluency.js";

/* ------------------------------------------------------------------ */
/* Fluidité 3-2-1 : la technique 4/3/2 (Maurice, Nation) adaptée au    */
/* téléphone. Le même sujet trois fois, avec de moins en moins de      */
/* temps ; entre le tour 1 et le tour 2, trois corrections pour ne pas  */
/* répéter ses erreurs.                                                */
/* ------------------------------------------------------------------ */

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s % 60))).padStart(2, "0")}`;

export default function FluencyDrill({ state, onClose, onAnalyze, onDone }) {
  const s = state.settings;
  const [topic, setTopic] = useState(null);
  const [phase, setPhase] = useState("pick"); // pick | prep | round | feedback | between | results
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(0);
  const [live, setLive] = useState("");
  const [rounds, setRounds] = useState([]);
  const [fb, setFb] = useState(null);
  const [fbLoading, setFbLoading] = useState(false);
  const [err, setErr] = useState("");
  const stopRef = useRef(false);
  const curRef = useRef(null);
  const alive = useRef(true);
  const lockRef = useRef(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopRef.current = true;
      if (curRef.current) curRef.current.stop();
      cancelSpeech();
      if (lockRef.current) lockRef.current.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (phase !== "prep") return undefined;
    setLeft(30);
    const t = setInterval(() => setLeft((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [phase]);

  async function keepAwake() {
    try {
      if (navigator.wakeLock && !lockRef.current) lockRef.current = await navigator.wakeLock.request("screen");
    } catch {
      /* non pris en charge */
    }
  }

  async function runRound(i) {
    const sec = ROUNDS[i];
    setIdx(i);
    setPhase("round");
    setErr("");
    setLive("");
    stopRef.current = false;
    keepAwake();
    if (navigator.vibrate) navigator.vibrate(25);
    const start = performance.now();
    const parts = [];
    const pending = [];
    const elapsed = () => (performance.now() - start) / 1000;
    const tick = setInterval(() => {
      const l = Math.max(0, sec - elapsed());
      if (alive.current) setLeft(l);
      if (l <= 0) {
        stopRef.current = true;
        if (curRef.current) curRef.current.stop();
      }
    }, 250);
    setLeft(sec);
    let fatal = null;
    while (!stopRef.current && elapsed() < sec - 0.8) {
      const remaining = Math.max(1000, (sec - elapsed()) * 1000);
      if (needsRecorder()) {
        unlockAudio();
        const rec = recordTurn({ silenceMs: 2500, noSpeechMs: Math.min(remaining, 15000), maxMs: remaining });
        curRef.current = rec;
        const got = await rec.promise;
        curRef.current = null;
        if (got.error) {
          fatal = got.error;
          break;
        }
        if (got.wavBase64) {
          const k = parts.length;
          parts.push("");
          setLive((x) => `${x}${x ? " " : ""}…`);
          pending.push(
            transcribeWav({ apiKey: s.apiKey, model: s.model, wavBase64: got.wavBase64 })
              .then((t) => {
                parts[k] = t;
              })
              .catch(() => {})
          );
        }
      } else if (getSR()) {
        const base = parts.join(" ");
        const l = listen({ lang: s.recognitionLang, silenceMs: 2500, noSpeechMs: Math.min(remaining, 12000), maxMs: remaining, onPartial: (t) => alive.current && setLive(`${base} ${t}`.trim()) });
        curRef.current = l;
        const r = await l.promise;
        curRef.current = null;
        if (r.error) {
          fatal = r.error;
          break;
        }
        if (r.transcript) parts.push(r.transcript);
        if (alive.current) setLive(parts.join(" "));
      } else {
        fatal = "unsupported";
        break;
      }
    }
    clearInterval(tick);
    await Promise.all(pending);
    const seconds = Math.min(sec, Math.max(1, elapsed()));
    const transcript = parts.filter(Boolean).join(" ").trim();
    if (!alive.current) return;
    if (fatal) {
      setErr(speechErrorMessage(fatal));
      setPhase("between");
      return;
    }
    const round = { seconds: Math.round(seconds), transcript, metrics: computeSpeechMetrics([{ transcript, durationMs: seconds * 1000 }]) };
    const next = [...rounds.slice(0, i), round];
    setRounds(next);
    if (i === 0) {
      setPhase("feedback");
      if (transcript.split(/\s+/).length >= 15 && s.apiKey) {
        setFbLoading(true);
        try {
          const out = await quickFeedback({ apiKey: s.apiKey, model: s.model, topic: topic.en, transcript, level: state.profile.level });
          if (alive.current) setFb(out);
        } catch (e) {
          if (alive.current) setFb({ corrections: [], tipFr: "", error: e.message });
        }
        if (alive.current) setFbLoading(false);
      }
    } else if (i < ROUNDS.length - 1) setPhase("between");
    else {
      setPhase("results");
      if (onDone) onDone(next, topic);
    }
  }

  function stopEarly() {
    stopRef.current = true;
    if (curRef.current) curRef.current.stop();
  }

  const header = (
    <div className="ag-row between" style={{ marginTop: 14 }}>
      <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={() => { stopEarly(); onClose(); }}>
        Retour
      </button>
      <span className="ag-kicker">Fluidité 3-2-1</span>
    </div>
  );

  if (phase === "pick") {
    return (
      <div>
        {header}
        <h1 className="ag-title" style={{ marginTop: 16 }}>
          Le même sujet, <em>trois fois plus vite.</em>
        </h1>
        <p className="ag-sub">
          Tu parles 2 minutes, puis 1 min 30, puis 1 minute, sans t'arrêter. Entre le premier et le deuxième tour, trois corrections à appliquer. Le débit monte et les hésitations baissent d'un tour à l'autre : c'est la technique 4/3/2, adaptée au téléphone.
        </p>
        {FLUENCY_TOPICS.map((t) => (
          <button key={t.id} className="ag-unit" onClick={() => { setTopic(t); setPhase("prep"); }}>
            <div className="nm">{t.fr}</div>
            <div className="gl">{t.en}</div>
          </button>
        ))}
      </div>
    );
  }

  if (phase === "prep") {
    return (
      <div>
        {header}
        <div className="ag-kicker" style={{ marginTop: 18 }}>Préparation · {left} s</div>
        <h1 className="ag-title" style={{ marginTop: 6 }}>{topic.fr}</h1>
        <p className="ag-you" style={{ marginTop: 8 }}>{topic.en}</p>
        <div className="ag-goals">
          <div className="ag-kicker">Organise ton idée, sans écrire de phrases</div>
          <p><span>1</span>L'idée principale en une phrase.</p>
          <p><span>2</span>Deux raisons, chacune avec un exemple concret.</p>
          <p><span>3</span>Une conclusion : So, to sum up...</p>
        </div>
        <button className="ag-btn" style={{ width: "100%", marginTop: 16 }} onClick={() => runRound(0)}>
          {left > 0 ? "Je suis prêt : tour 1 (2 min)" : "C'est parti : tour 1 (2 min)"}
        </button>
      </div>
    );
  }

  if (phase === "round") {
    const sec = ROUNDS[idx];
    const pct = Math.max(0, Math.min(100, ((sec - left) / sec) * 100));
    return (
      <div>
        {header}
        <div className="ag-dots" style={{ marginTop: 14 }}>
          {ROUNDS.map((_, k) => (
            <i key={k} className={k < idx ? "done" : k === idx ? "on" : ""} />
          ))}
        </div>
        <div className="ag-kicker" style={{ marginTop: 14 }}>Tour {idx + 1} sur 3 · parle sans t'arrêter</div>
        <div className="ag-clock">{fmt(left)}</div>
        <div className="ag-bar gold"><i style={{ width: `${pct}%` }} /></div>
        <p className="ag-note" style={{ marginTop: 10 }}>{topic.en}</p>
        <div className="ag-card ag-transcript" style={{ marginTop: 12, minHeight: 120 }}>
          <p className="ag-you" style={{ margin: 0 }}>{live || "Je t'écoute..."}</p>
        </div>
        <button className="ag-btn ghost" style={{ width: "100%", marginTop: 12 }} onClick={stopEarly}>
          J'ai terminé
        </button>
      </div>
    );
  }

  const last = rounds[rounds.length - 1];

  if (phase === "feedback") {
    return (
      <div>
        {header}
        <div className="ag-kicker" style={{ marginTop: 18 }}>Avant le tour 2</div>
        <h1 className="ag-title" style={{ marginTop: 6 }}>
          Corrige ces points, <em>puis recommence.</em>
        </h1>
        <p className="ag-sub">
          Tour 1 : {last.metrics ? `${last.metrics.words} mots${last.metrics.wpm ? `, ${last.metrics.wpm} mots par minute` : ""}` : "trop court pour être mesuré"}. Le prochain tour dure 1 min 30 : même contenu, plus vite, avec ces corrections.
        </p>
        {fbLoading ? <p className="ag-note">Je relève tes erreurs...</p> : null}
        {fb && fb.corrections.length
          ? fb.corrections.map((c, k) => (
              <div className="ag-pair" key={k}>
                <div className="was">{c.said}</div>
                <div className="now">{c.better}</div>
                <p className="ag-note" style={{ margin: "4px 0 0" }}>{c.whyFr}</p>
              </div>
            ))
          : null}
        {fb && fb.tipFr ? <p className="ag-p">{fb.tipFr}</p> : null}
        {fb && fb.error ? <p className="ag-note">Corrections indisponibles : {fb.error}</p> : null}
        <button className="ag-btn" style={{ width: "100%", marginTop: 14 }} disabled={fbLoading} onClick={() => runRound(1)}>
          Tour 2 (1 min 30)
        </button>
      </div>
    );
  }

  if (phase === "between") {
    const nextIdx = rounds.length;
    return (
      <div>
        {header}
        {err ? <div className="ag-alert" style={{ marginTop: 14 }}>{err}</div> : null}
        <div className="ag-kicker" style={{ marginTop: 18 }}>Tour {rounds.length} terminé</div>
        <h1 className="ag-title" style={{ marginTop: 6 }}>
          {last && last.metrics && last.metrics.wpm ? `${last.metrics.wpm} mots par minute.` : "Tour enregistré."} <em>Encore plus fluide.</em>
        </h1>
        <p className="ag-sub">Dernier tour : 1 minute. Garde les mêmes idées, va droit au but, sans t'arrêter.</p>
        {nextIdx < ROUNDS.length ? (
          <button className="ag-btn" style={{ width: "100%", marginTop: 14 }} onClick={() => runRound(nextIdx)}>
            Tour {nextIdx + 1} ({ROUNDS[nextIdx] === 60 ? "1 min" : "1 min 30"})
          </button>
        ) : null}
      </div>
    );
  }

  /* Résultats */
  const wpmGain = roundGain(rounds, "wpm");
  const fillGain = roundGain(rounds, "fillersPer100");
  return (
    <div>
      {header}
      <h1 className="ag-title" style={{ marginTop: 16 }}>
        {wpmGain != null && wpmGain > 0 ? (
          <>
            Débit +{wpmGain} % <em>en trois tours.</em>
          </>
        ) : (
          <>
            Trois tours <em>terminés.</em>
          </>
        )}
      </h1>
      <p className="ag-sub">
        {wpmGain != null && wpmGain > 0
          ? `Tu es passé de ${rounds[0].metrics.wpm} à ${rounds[rounds.length - 1].metrics.wpm} mots par minute${fillGain != null && fillGain < 0 ? `, avec ${Math.abs(fillGain)} % d'hésitations en moins` : ""}. Ce gain d'automatisme se consolide si tu refais l'exercice sur d'autres sujets.`
          : "Le débit n'a pas augmenté cette fois : au prochain essai, garde exactement les mêmes idées et concentre-toi sur la continuité."}
      </p>
      <div className="ag-metrics">
        {rounds.map((r, k) => (
          <div className="ag-metric" key={k} data-s={k === rounds.length - 1 ? "ok" : "mid"}>
            <span className="dot" />
            <span className="lb">
              Tour {k + 1}
              <i>{r.seconds} s · {r.metrics ? `${r.metrics.words} mots, ${r.metrics.fillersPer100} hésitations / 100 mots` : "trop court"}</i>
            </span>
            <b>{r.metrics && r.metrics.wpm ? r.metrics.wpm : "n.d."}</b>
            <span className="dl">mots/min</span>
          </div>
        ))}
      </div>
      <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 16 }}>
        {last && last.transcript ? (
          <button className="ag-btn" onClick={() => onAnalyze(rounds, topic)}>
            Analyse complète du dernier tour
          </button>
        ) : null}
        <button className="ag-btn ghost" onClick={onClose}>
          Terminer
        </button>
      </div>
    </div>
  );
}
