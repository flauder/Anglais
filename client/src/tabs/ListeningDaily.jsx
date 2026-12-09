import React, { useState, useEffect, useRef } from "react";
import { generateListening } from "../gemini.js";
import { canSpeak, speak, cancelSpeech } from "../speech.js";
import { markActivity, recordListening, buildWordCard, wordCardId, normText } from "../pedagogy.js";
import { markDay, bumpDay } from "../units.js";
import { applyItems, challengeLevel, ensureAbility, levelIdx } from "../ability.js";

const splitSentences = (t) => String(t || "").match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) || [];

/* Écoute du jour : écouter sans lire, répondre, puis lire en suivant. */
export default function ListeningDaily({ state, persist, today, onClose }) {
  const [phase, setPhase] = useState("loading");
  const [ex, setEx] = useState(null);
  const [err, setErr] = useState("");
  const [plays, setPlays] = useState(0);
  const [playing, setPlaying] = useState(-1);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState([]);
  const [added, setAdded] = useState(false);
  const stopRef = useRef(false);
  const alive = useRef(true);

  const s = state.settings;
  // Difficulté : un cran au-dessus du niveau d'écoute mesuré, sauf si les deux dernières écoutes ont été difficiles.
  const recent = ((state.profile.listening && state.profile.listening.recent) || []).slice(-2);
  const recentAvg = recent.length ? recent.reduce((x, r) => x + r.score, 0) / recent.length / 100 : null;
  const ab = ensureAbility(state.profile, today).ability;
  const [level] = useState(() => challengeLevel(ab.domains.listening.theta, recentAvg));

  async function load() {
    setErr("");
    setPhase("loading");
    try {
      const out = await generateListening({
        apiKey: s.apiKey,
        model: s.model,
        level,
        interests: s.interests || [],
        goals: s.goals || [],
        seed: String(Date.now()).slice(-6),
      });
      if (!alive.current) return;
      setEx(out);
      setPhase("listen");
    } catch (e) {
      if (alive.current) {
        setErr(e.message || "Impossible de préparer l'écoute.");
        setPhase("error");
      }
    }
  }

  useEffect(() => {
    alive.current = true;
    if (!s.apiKey) {
      setErr("Renseigne ta clé Gemini dans Réglages pour générer l'écoute du jour.");
      setPhase("error");
    } else load();
    return () => {
      alive.current = false;
      stopRef.current = true;
      cancelSpeech();
    };
  }, []);

  async function play(rate = 0.92) {
    if (!canSpeak() || !ex) return;
    stopRef.current = false;
    const parts = splitSentences(ex.text);
    setPlays((p) => p + 1);
    for (let i = 0; i < parts.length; i++) {
      if (stopRef.current || !alive.current) break;
      setPlaying(i);
      await speak(parts[i], { voiceURI: s.voiceURI, rate });
    }
    if (alive.current) setPlaying(-1);
  }

  function stop() {
    stopRef.current = true;
    cancelSpeech();
    setPlaying(-1);
  }

  function pick(n) {
    if (picked[qi] != null) return;
    const next = [...picked];
    next[qi] = n;
    setPicked(next);
  }

  function nextQ() {
    if (qi + 1 < ex.questions.length) {
      setQi(qi + 1);
      return;
    }
    const correct = ex.questions.filter((q, k) => picked[k] === q.answer).length;
    const score = correct / ex.questions.length;
    persist((prev) => ({
      ...prev,
      profile: applyItems(
        bumpDay(markDay({ ...markActivity(prev.profile, today), listening: recordListening(prev.profile.listening, score, today) }, "listen", today), today, { listenN: 1, listenScore: score }),
        "listening",
        ex.questions.map((q, k) => ({ b: levelIdx(level), correct: picked[k] === q.answer, guess: 0.25 })),
        `Écoute du jour (${level}) : ${correct} sur ${ex.questions.length}`,
        today
      ),
    }));
    stop();
    setPhase("review");
  }

  function addWords() {
    persist((prev) => {
      const cards = prev.profile.vocabCards || [];
      const add = ex.glossary
        .filter((g) => !cards.some((c) => c.id === wordCardId(g.word) || normText(c.word) === normText(g.word)))
        .map((g) => ({ ...buildWordCard({ word: g.word, meaningFr: g.meaningFr, exampleEn: g.exampleEn, cueFr: g.meaningFr, domain: "everyday" }, today), context: `Écoute : ${ex.title}` }));
      return { ...prev, profile: { ...prev.profile, vocabCards: [...cards, ...add].slice(-300) } };
    });
    setAdded(true);
  }

  const header = (
    <div className="ag-row between" style={{ marginTop: 14 }}>
      <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={() => { stop(); onClose(); }}>
        Retour
      </button>
      <span className="ag-kicker">Écoute du jour</span>
    </div>
  );

  if (phase === "loading") {
    return (
      <div>
        {header}
        <p className="ag-sub" style={{ marginTop: 40, textAlign: "center" }}>Préparation d'un texte à ton niveau...</p>
      </div>
    );
  }
  if (phase === "error") {
    return (
      <div>
        {header}
        <div className="ag-alert" style={{ marginTop: 20 }}>{err}</div>
        {s.apiKey ? (
          <button className="ag-btn" onClick={load}>
            Réessayer
          </button>
        ) : null}
      </div>
    );
  }

  const correct = ex.questions.filter((q, k) => picked[k] === q.answer).length;
  const glossWords = ex.glossary.map((g) => g.word.toLowerCase());
  const sentences = splitSentences(ex.text);

  if (phase === "listen" || phase === "quiz") {
    const q = ex.questions[qi];
    return (
      <div>
        {header}
        <h1 className="ag-title" style={{ marginTop: 16 }}>{ex.title}</h1>
        <p className="ag-sub">Écoute d'abord sans lire. Le texte s'affichera après les questions.</p>
        <div className="ag-row" style={{ margin: "14px 0" }}>
          {playing >= 0 ? (
            <button className="ag-btn ghost" onClick={stop}>
              Arrêter
            </button>
          ) : (
            <>
              <button className="ag-btn" onClick={() => play(0.92)} disabled={!canSpeak()}>
                {plays ? "Réécouter" : "Écouter"}
              </button>
              {plays ? (
                <button className="ag-btn ghost" onClick={() => play(0.78)}>
                  Plus lentement
                </button>
              ) : null}
            </>
          )}
        </div>
        {!canSpeak() ? <div className="ag-alert">La voix n'est pas disponible sur cet appareil.</div> : null}
        {phase === "listen" ? (
          <button className="ag-btn" disabled={!plays} onClick={() => setPhase("quiz")} style={{ width: "100%" }}>
            Répondre aux questions
          </button>
        ) : (
          <div className="ag-card">
            <div className="ag-kicker">
              Question {qi + 1} / {ex.questions.length}
            </div>
            <p className="ag-diag-q" style={{ fontSize: 20, margin: "10px 0 12px" }}>{q.q}</p>
            {q.options.map((o, n) => {
              const cls = picked[qi] == null ? "" : n === q.answer ? " right-pick" : n === picked[qi] ? " wrong-pick" : "";
              return (
                <button key={n} className={`ag-quiz-opt${cls}`} onClick={() => pick(n)}>
                  {o}
                </button>
              );
            })}
            {picked[qi] != null ? (
              <>
                <p className="ag-note ink">{q.whyFr}</p>
                <button className="ag-btn" onClick={nextQ}>
                  {qi + 1 < ex.questions.length ? "Question suivante" : "Voir le texte"}
                </button>
              </>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {header}
      <h1 className="ag-title" style={{ marginTop: 16 }}>
        {correct} / {ex.questions.length} <em>{correct === ex.questions.length ? "tout compris." : correct >= ex.questions.length / 2 ? "l'essentiel compris." : "à réécouter."}</em>
      </h1>
      <p className="ag-sub">Relis en écoutant : la phrase lue s'illumine. Les mots clés sont en gras.</p>
      <div className="ag-row" style={{ margin: "12px 0" }}>
        {playing >= 0 ? (
          <button className="ag-btn ghost" onClick={stop}>
            Arrêter
          </button>
        ) : (
          <button className="ag-btn" onClick={() => play(0.9)}>
            Écouter en lisant
          </button>
        )}
      </div>
      <div className="ag-card ag-reading">
        {sentences.map((sent, i) => (
          <span key={i} className={i === playing ? "on" : ""}>
            {sent.split(/(\s+)/).map((w, k) => {
              const clean = w.toLowerCase().replace(/[^a-z'-]/g, "");
              const hit = clean && glossWords.some((g) => g.split(" ")[0] === clean);
              return hit ? <b key={k}>{w}</b> : <React.Fragment key={k}>{w}</React.Fragment>;
            })}{" "}
          </span>
        ))}
      </div>
      <section className="ag-sec">
        <h2>Mots à retenir</h2>
        {ex.glossary.map((g) => (
          <div className="ag-gap" key={g.word}>
            <div className="word">
              <b>{g.word}</b> <span>{g.meaningFr}</span>
            </div>
            <div className="ex">{g.exampleEn}</div>
          </div>
        ))}
        <div className="ag-row" style={{ marginTop: 10 }}>
          <button className="ag-btn" onClick={addWords} disabled={added}>
            {added ? "Ajoutés à tes révisions" : "Ajouter à mes révisions"}
          </button>
          <button className="ag-btn ghost" onClick={() => { stop(); onClose(); }}>
            Terminer
          </button>
        </div>
      </section>
    </div>
  );
}
