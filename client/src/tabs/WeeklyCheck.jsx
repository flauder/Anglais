import React, { useState, useEffect, useRef } from "react";
import { shuffleExercise, markActivity } from "../pedagogy.js";
import { CHECK_SEQUENCE, nextCheckItem, applyCheckAnswer, finishCheck } from "../weekly.js";
import { ensureAbility, describeTheta, DOMAINS } from "../ability.js";
import { canSpeak, speak, cancelSpeech } from "../speech.js";
import { markDay } from "../units.js";

/* Point hebdo : 8 questions, 4 minutes, sans correction pendant, pour mesurer l'évolution réelle. */
export default function WeeklyCheck({ state, persist, today, onClose }) {
  const [start] = useState(() => ensureAbility(state.profile, today));
  const work = useRef(start);
  const [i, setI] = useState(0);
  const [item, setItem] = useState(() => shuffleExercise(nextCheckItem(start, CHECK_SEQUENCE[0], [], today)));
  const [answers, setAnswers] = useState([]);
  const [plays, setPlays] = useState(0);
  const [locked, setLocked] = useState(false);
  const [done, setDone] = useState(false);
  const s = state.settings;

  useEffect(() => {
    setPlays(0);
    if (item && item.audio && canSpeak()) {
      const t = setTimeout(() => {
        speak(item.audio, { voiceURI: s.voiceURI, rate: 0.92 });
        setPlays(1);
      }, 350);
      return () => {
        clearTimeout(t);
        cancelSpeech();
      };
    }
    return undefined;
  }, [item && item.id]);

  useEffect(() => () => cancelSpeech(), []);

  function pick(n) {
    if (locked || !item) return;
    setLocked(true);
    cancelSpeech();
    const correct = n === item.answer;
    const domain = CHECK_SEQUENCE[i];
    work.current = applyCheckAnswer(work.current, item, correct, today);
    const nextAnswers = [...answers, { id: item.id, domain, correct, q: item.audio ? `« ${item.audio} » ${item.q}` : item.q, picked: item.options[n], right: item.options[item.answer], why: item.why }];
    setAnswers(nextAnswers);
    setTimeout(() => {
      setLocked(false);
      if (i + 1 >= CHECK_SEQUENCE.length) {
        const fin = finishCheck(start, work.current, nextAnswers, today);
        persist((prev) => ({ ...prev, profile: markDay({ ...markActivity(prev.profile, today), ability: fin.ability }, "check", today) }));
        work.current = fin;
        setDone(true);
        return;
      }
      const nxt = nextCheckItem(work.current, CHECK_SEQUENCE[i + 1], nextAnswers.map((a) => a.id), today);
      setI(i + 1);
      setItem(nxt ? shuffleExercise(nxt) : null);
    }, 250);
  }

  const header = (
    <div className="ag-row between" style={{ marginTop: 14 }}>
      <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={onClose}>
        {done ? "Retour" : "Quitter"}
      </button>
      <span className="ag-kicker">Point hebdo</span>
    </div>
  );

  if (done) {
    const before = start.ability.domains;
    const after = work.current.ability.domains;
    const misses = answers.filter((a) => !a.correct);
    const ok = answers.length - misses.length;
    return (
      <div>
        {header}
        <h1 className="ag-title" style={{ marginTop: 16 }}>
          {ok} sur {answers.length}, <em>niveau mis à jour.</em>
        </h1>
        <p className="ag-sub">Ces questions s'ajoutent à tout ce que tu as fait cette semaine pour estimer ton niveau. Une semaine ne suffit pas pour conclure : c'est la tendance sur un mois qui compte.</p>
        <div className="ag-metrics">
          {DOMAINS.filter((d) => d.key !== "speaking").map((d) => {
            const b = describeTheta(before[d.key].theta);
            const a = describeTheta(after[d.key].theta);
            const delta = Math.round((after[d.key].theta - before[d.key].theta) * 100) / 100;
            return (
              <div className="ag-metric" key={d.key} data-s={delta > 0.02 ? "ok" : delta < -0.02 ? "low" : "mid"}>
                <span className="dot" />
                <span className="lb">
                  {d.label}
                  <i>avant : {b.level}, {b.pct} %</i>
                </span>
                <b>
                  {a.level} <span style={{ fontSize: 13, color: "var(--faint)" }}>{a.pct} %</span>
                </b>
                <span className={`dl${delta > 0 ? " up" : delta < 0 ? " down" : ""}`}>{delta ? `${delta > 0 ? "+" : ""}${delta}` : ""}</span>
              </div>
            );
          })}
        </div>
        {misses.length ? (
          <section className="ag-sec">
            <h2>À retenir</h2>
            {misses.map((m) => (
              <div className="ag-pair" key={m.id}>
                <div className="tag">{m.q}</div>
                <div className="was">{m.picked}</div>
                <div className="now">{m.right}</div>
                <p className="ag-note" style={{ margin: "4px 0 0" }}>{m.why}</p>
              </div>
            ))}
          </section>
        ) : null}
        <button className="ag-btn" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>
          Terminer
        </button>
      </div>
    );
  }

  if (!item) {
    return (
      <div>
        {header}
        <p className="ag-sub" style={{ marginTop: 30 }}>Plus de question disponible pour le moment.</p>
      </div>
    );
  }

  return (
    <div>
      {header}
      <div className="ag-bar gold" style={{ marginTop: 12 }}>
        <i style={{ width: `${(i / CHECK_SEQUENCE.length) * 100}%` }} />
      </div>
      <div className="ag-kicker" style={{ marginTop: 14 }}>
        Question {i + 1} sur {CHECK_SEQUENCE.length} · {DOMAINS.find((d) => d.key === CHECK_SEQUENCE[i]).label}
      </div>
      <p className="ag-diag-q">{item.q}</p>
      {item.audio ? (
        <div className="ag-row" style={{ marginBottom: 10 }}>
          <button
            className="ag-btn ghost sm"
            disabled={plays >= 2 || !canSpeak()}
            onClick={() => {
              speak(item.audio, { voiceURI: s.voiceURI, rate: 0.92 });
              setPlays(plays + 1);
            }}
          >
            {plays >= 2 ? "Écoute terminée" : plays === 0 ? "Écouter" : "Réécouter une fois"}
          </button>
        </div>
      ) : null}
      {item.options.map((o, n) => (
        <button key={n} className="ag-quiz-opt" onClick={() => pick(n)} disabled={locked}>
          {o}
        </button>
      ))}
      <p className="ag-note" style={{ marginTop: 10 }}>Pas de correction pendant le point : tu verras tes erreurs à la fin.</p>
    </div>
  );
}
