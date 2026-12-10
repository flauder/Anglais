import React, { useState, useEffect, useMemo } from "react";
import { SECTIONS } from "../bank.js";
import { MAX_ITEMS, estimateAbility, levelIndex, pickNextItem, shouldStop, summarizeSection, draftStatus, saveSection, finalizeDiagnostic } from "../assess.js";
import { shuffleExercise, SKILLS, markActivity } from "../pedagogy.js";
import { UNITS } from "../units.js";
import { canSpeak, speak, cancelSpeech } from "../speech.js";
import SkillRadar from "../components/SkillRadar.jsx";
import Trajectory from "../components/Trajectory.jsx";
import { practicePace } from "../trajectory.js";
import { applyMeasure } from "../ability.js";

export const TOPIC_LABELS = {
  tense: "Temps verbaux",
  perfect: "Present perfect, for et since",
  prep: "Prépositions",
  modal: "Modaux",
  cond: "Conditionnels",
  passive: "Passif",
  reported: "Discours rapporté",
  relative: "Relatives",
  gerund: "Formes en -ing",
  quantity: "Quantités et indénombrables",
  compar: "Comparatifs",
  pattern: "Structures réflexes",
  question: "Questions",
  structure: "Structures avancées",
  falsefriend: "Faux amis",
  work: "Vocabulaire du travail",
  base: "Vocabulaire de base",
  collocation: "Collocations",
  feeling: "Émotions",
  adjective: "Adjectifs",
  verb: "Verbes précis",
  phrasal: "Verbes à particule",
  listening: "Écoute",
};

const SECTION_LABEL = { grammar: "Grammaire", vocabulary: "Vocabulaire", listening: "Écoute", speaking: "Oral" };

function span(s) {
  return s.low === s.high ? s.level : `${s.level} (de ${s.low} à ${s.high})`;
}

function SectionRun({ section, settings, onFinish, onAbort }) {
  const [log, setLog] = useState([]);
  const [item, setItem] = useState(() => shuffleExercise(pickNextItem(section.items, [], 2.5)));
  const [plays, setPlays] = useState(0);
  const [locked, setLocked] = useState(false);

  const isListening = section.id === "listening";

  useEffect(() => {
    setPlays(0);
    if (isListening && canSpeak()) {
      const t = setTimeout(() => {
        speak(item.audio, { voiceURI: settings.voiceURI, rate: 0.92 });
        setPlays(1);
      }, 350);
      return () => {
        clearTimeout(t);
        cancelSpeech();
      };
    }
    return undefined;
  }, [item.id]);

  useEffect(() => () => cancelSpeech(), []);

  function pick(n) {
    if (locked) return;
    setLocked(true);
    cancelSpeech();
    const entry = { id: item.id, lvl: item.lvl, topic: item.topic, correct: n === item.answer, picked: item.options[n], right: item.options[item.answer], q: item.q, why: item.why, audio: item.audio || "" };
    const nextLog = [...log, entry];
    const est = estimateAbility(nextLog.map((r) => ({ b: levelIndex(r.lvl), correct: r.correct })));
    setTimeout(() => {
      setLog(nextLog);
      setLocked(false);
      if (shouldStop(nextLog.length, est.se, section.items.length)) {
        onFinish(nextLog);
        return;
      }
      const nxt = pickNextItem(section.items, nextLog.map((r) => r.id), est.theta);
      if (!nxt) onFinish(nextLog);
      else setItem(shuffleExercise(nxt));
    }, 280);
  }

  function replay() {
    if (plays >= 2 || !canSpeak()) return;
    speak(item.audio, { voiceURI: settings.voiceURI, rate: 0.92 });
    setPlays(plays + 1);
  }

  const total = Math.min(MAX_ITEMS, section.items.length);
  return (
    <div>
      <div className="ag-row between" style={{ marginTop: 14 }}>
        <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={onAbort}>
          Quitter
        </button>
        <span className="ag-kicker">
          {section.label} · {log.length + 1} / ~{total}
        </span>
      </div>
      <div className="ag-bar gold" style={{ marginTop: 10 }}>
        <i style={{ width: `${Math.min(100, (log.length / total) * 100)}%` }} />
      </div>
      <p className="ag-diag-q">{item.q}</p>
      {isListening ? (
        <div className="ag-row" style={{ marginBottom: 10 }}>
          <button className="ag-btn ghost sm" onClick={replay} disabled={plays >= 2 || !canSpeak()}>
            {plays >= 2 ? "Écoute terminée" : plays === 0 ? "Écouter" : "Réécouter une fois"}
          </button>
          {!canSpeak() ? <span className="ag-note">La voix n'est pas disponible sur cet appareil.</span> : null}
        </div>
      ) : null}
      {item.options.map((opt, n) => (
        <button key={n} className="ag-quiz-opt" onClick={() => pick(n)} disabled={locked}>
          {opt}
        </button>
      ))}
      <p className="ag-note" style={{ marginTop: 10 }}>
        Pas de correction pendant le test : tu verras tes erreurs à la fin de la partie.
      </p>
    </div>
  );
}

function SectionResult({ section, log, summary, onDone }) {
  const misses = log.filter((r) => !r.correct);
  return (
    <div>
      <div className="ag-kicker" style={{ marginTop: 18 }}>
        {section.label}
      </div>
      <div className="ag-big" style={{ marginTop: 6 }}>
        {summary.level}
      </div>
      <p className="ag-p">
        {summary.correct} bonne{summary.correct > 1 ? "s" : ""} réponse{summary.correct > 1 ? "s" : ""} sur {summary.n}. Niveau estimé entre {summary.low} et {summary.high}, fiabilité {summary.reliability}.
      </p>
      {misses.length ? (
        <>
          <div className="ag-kicker" style={{ marginTop: 14 }}>
            Tes erreurs
          </div>
          {misses.slice(0, 8).map((m) => (
            <div className="ag-fix" key={m.id}>
              <p className="ag-note" style={{ marginBottom: 4 }}>{m.audio ? `« ${m.audio} »` : m.q}</p>
              <p style={{ margin: 0 }}>
                <s>{m.picked}</s> <b>{m.right}</b>
              </p>
              <p className="ag-note" style={{ marginTop: 4 }}>{m.why}</p>
            </div>
          ))}
        </>
      ) : (
        <p className="ag-p">Aucune erreur sur cette partie.</p>
      )}
      <div className="ag-row" style={{ marginTop: 16 }}>
        <button className="ag-btn" onClick={onDone}>
          Continuer
        </button>
      </div>
    </div>
  );
}

function Result({ result, onClose, goTab, state, today }) {
  const rows = SKILLS.map((k) => ({ ...k, level: result.skills[k.key] }));
  const topics = Object.entries(result.weakTopics || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const units = UNITS.map((u) => ({ u, score: u.topics.reduce((a, t) => a + ((result.weakTopics || {})[t] || 0), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
  const sec = result.sections;
  return (
    <div>
      <div className="ag-kicker" style={{ marginTop: 18 }}>
        Ton niveau de départ
      </div>
      <div className="ag-big" style={{ marginTop: 6 }}>
        {result.level}
      </div>
      <p className="ag-p">
        Mesuré sur {sec.grammar.n + sec.vocabulary.n + sec.listening.n} questions et {sec.speaking.wordCount} mots parlés. C'est une estimation sérieuse mais indicative, pas un certificat.
      </p>
      <div className="ag-card" style={{ padding: 8 }}>
        <SkillRadar baseline={null} now={result.skills} />
      </div>
      <div className="ag-card">
        {rows.map((r) => (
          <div className="ag-skill" key={r.key}>
            <span>{r.label}</span>
            <b>{r.level}</b>
          </div>
        ))}
      </div>
      <div className="ag-card">
        <div className="ag-kicker">Précision par partie</div>
        {["grammar", "vocabulary", "listening"].map((id) => (
          <p className="ag-note ink" key={id} style={{ margin: "8px 0 0" }}>
            {SECTION_LABEL[id]} : {span(sec[id])}, {sec[id].correct} sur {sec[id].n}, fiabilité {sec[id].reliability}.
          </p>
        ))}
        <p className="ag-note ink" style={{ margin: "8px 0 0" }}>
          Oral : {sec.speaking.level}
          {sec.speaking.avgLatencyMs ? `, délai moyen avant de parler ${(sec.speaking.avgLatencyMs / 1000).toFixed(1).replace(".", ",")} s` : ""}.
        </p>
      </div>
      {topics.length ? (
        <div className="ag-card">
          <div className="ag-kicker">Points à travailler en premier</div>
          <p className="ag-p" style={{ margin: "8px 0 0" }}>
            {topics.map(([t]) => TOPIC_LABELS[t] || t).join(", ")}.
          </p>
          {units.length ? (
            <p className="ag-note" style={{ marginTop: 8 }}>
              Unités conseillées : {units.map((x) => x.u.title).join(", ")}.
            </p>
          ) : null}
        </div>
      ) : null}
      <section className="ag-sec">
        <h2>Ta trajectoire vers {state.settings.targetLevel || "B2"}</h2>
        <Trajectory level={result.level} target={state.settings.targetLevel || "B2"} doneHours={0} pace={practicePace(state.profile, today)} goal={state.settings.dailyGoalMin || 15} today={today} />
      </section>
      <div className="ag-row" style={{ marginTop: 14 }}>
        <button className="ag-btn" onClick={() => { onClose(); goTab("path"); }}>
          Voir mon parcours
        </button>
        <button className="ag-btn ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>
  );
}

/* Hub du bilan : quatre parties, faisables en plusieurs fois (7 jours). */
export default function Diagnostic({ state, persist, today, startMode = "hub", onClose, onSpeak, goTab }) {
  const [mode, setMode] = useState(startMode);
  const [running, setRunning] = useState(null);
  const [done, setDone] = useState(null);

  const status = useMemo(() => draftStatus(state.profile, today), [state.profile, today]);
  const history = (state.profile.diag && state.profile.diag.history) || [];
  const last = history[history.length - 1] || null;
  const firstTime = !state.profile.baseline || !state.profile.baseline.rigorous;

  function finishSection(section, log) {
    const summary = summarizeSection(log);
    persist((prev) => {
      let profile = saveSection(prev.profile, section.id, summary, today);
      profile = markActivity(profile, today);
      const domain = section.id === "listening" ? "listening" : section.id;
      profile = applyMeasure(profile, domain, summary.theta, `Bilan, ${section.label.toLowerCase()} : ${summary.level}`, today);
      const seen = { ...(profile.ability.seen || {}) };
      log.forEach((r) => (seen[r.id] = today));
      profile = { ...profile, ability: { ...profile.ability, seen, lastCheck: today } };
      const fin = finalizeDiagnostic(profile, today);
      return { ...prev, profile: fin.profile };
    });
    setDone({ section, log, summary });
    setRunning(null);
  }

  if (running) {
    return <SectionRun section={running} settings={state.settings} onFinish={(log) => finishSection(running, log)} onAbort={() => setRunning(null)} />;
  }
  if (done) {
    return (
      <SectionResult
        section={done.section}
        log={done.log}
        summary={done.summary}
        onDone={() => {
          setDone(null);
          const justFinished = state.profile.diag.history.length > 0 && !state.profile.diag.draft;
          setMode(justFinished ? "result" : "hub");
        }}
      />
    );
  }
  if (mode === "result" && last) {
    return <Result result={last} onClose={onClose} goTab={goTab} state={state} today={today} />;
  }

  const parts = [
    ...SECTIONS.map((s) => ({ id: s.id, title: s.label, hint: s.hint, minutes: s.minutes })),
    { id: "speaking", title: "Oral", hint: "Cinq tâches parlées, analysées par Gemini", minutes: 6 },
  ];
  return (
    <div>
      <div className="ag-row between" style={{ marginTop: 14 }}>
        <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={onClose}>
          Retour
        </button>
        <span className="ag-kicker">Bilan de niveau</span>
      </div>
      <h1 className="ag-title" style={{ marginTop: 18 }}>
        Mesurer ton niveau <em>pour de vrai.</em>
      </h1>
      <p className="ag-sub">
        Quatre parties, environ 18 minutes au total, à faire d'un coup ou sur sept jours. Les trois premières sont des questions objectives qui s'adaptent à tes réponses ; l'oral est analysé sur ce que tu dis vraiment.
      </p>
      {parts.map((p, i) => {
        const finished = status.have.includes(p.id);
        return (
          <div className="ag-card ag-diag-part" key={p.id}>
            <div className="ag-row between">
              <div>
                <div className="ag-kicker">
                  Partie {i + 1} · {p.minutes} min
                </div>
                <div className="ag-obj-title" style={{ marginTop: 2 }}>
                  {p.title}
                </div>
                <p className="ag-note" style={{ margin: "2px 0 0" }}>{p.hint}</p>
              </div>
              {finished ? <span className="ag-pill">faite</span> : null}
            </div>
            <div className="ag-row" style={{ marginTop: 10 }}>
              <button
                className={finished ? "ag-btn ghost sm" : "ag-btn sm"}
                onClick={() => {
                  if (p.id === "speaking") onSpeak();
                  else setRunning(SECTIONS.find((s) => s.id === p.id));
                }}
              >
                {finished ? "Refaire" : "Commencer"}
              </button>
            </div>
          </div>
        );
      })}
      {last ? (
        <button className="ag-reco" style={{ marginTop: 8 }} onClick={() => setMode("result")}>
          <span className="k">Dernier bilan</span>
          <span className="t">{last.level}</span>
          <span className="m">{last.date}</span>
        </button>
      ) : null}
      <p className="ag-note" style={{ marginTop: 14 }}>
        {firstTime
          ? "Ce premier bilan devient ton point de départ : le radar de progression se compare toujours à lui."
          : "Un nouveau bilan s'ajoute à ton historique et mesure ton évolution depuis ton point de départ."}
      </p>
    </div>
  );
}
