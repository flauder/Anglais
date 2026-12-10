import { markDay, bumpDay } from "../units.js";
import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  CATEGORIES,
  CATEGORY_KEYS,
  INTERVALS,
  applySpacedReview,
  markActivity,
  recordListening,
  similarity,
  wordDiff,
} from "../pedagogy.js";
import { buildListeningPool } from "../content.js";
import { getSR, canSpeak, speak, cancelSpeech, listen, speechErrorMessage } from "../speech.js";

/* ------------------------------------------------------------------ */
/* Exercice : dire (ou écrire) la phrase cible, puis se juger          */
/* ------------------------------------------------------------------ */

function SpeakDrill({ cue, target, note, settings, onJudge, onSkip, extra }) {
  const srOk = Boolean(getSR());
  const [phase, setPhase] = useState("ready");
  const [count, setCount] = useState(3);
  const [said, setSaid] = useState("");
  const [score, setScore] = useState(0);
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState("");
  const listenerRef = useRef(null);
  const timerRef = useRef(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      clearInterval(timerRef.current);
      if (listenerRef.current) listenerRef.current.stop();
      cancelSpeech();
    };
  }, []);

  function judge(text) {
    setSaid(text);
    setScore(text ? similarity(text, target) : 0);
    setPhase("judged");
  }

  async function beginListening() {
    if (!aliveRef.current) return;
    setPhase("listening");
    const l = listen({
      lang: settings.recognitionLang,
      silenceMs: 1800,
      noSpeechMs: 9000,
      maxMs: 20000,
      onPartial: (t) => aliveRef.current && setSaid(t),
    });
    listenerRef.current = l;
    const r = await l.promise;
    listenerRef.current = null;
    if (!aliveRef.current) return;
    if (r.error) {
      setErr(speechErrorMessage(r.error));
      setPhase("typing");
      return;
    }
    judge(r.transcript);
  }

  function startVoice() {
    setErr("");
    setSaid("");
    setPhase("countdown");
    let remaining = 3;
    setCount(remaining);
    timerRef.current = setInterval(() => {
      remaining -= 1;
      setCount(remaining);
      if (remaining <= 0) {
        clearInterval(timerRef.current);
        beginListening();
      }
    }, 1000);
  }

  const suggestion =
    score >= 0.85 ? "Très proche de la cible." : score >= 0.6 ? "Proche, vérifie les mots qui diffèrent." : "Assez éloigné de la cible.";

  return (
    <>
      <div className="ag-cue">{cue}</div>
      {extra}
      {err ? <div className="ag-alert">{err}</div> : null}

      {phase === "ready" && (
        <div className="ag-row">
          {srOk && (
            <button className="ag-btn" onClick={startVoice}>
              Répondre à voix haute
            </button>
          )}
          <button className={srOk ? "ag-btn ghost" : "ag-btn"} onClick={() => setPhase("typing")}>
            Écrire ma réponse
          </button>
          <button className="ag-btn ghost" onClick={onSkip}>
            Passer
          </button>
        </div>
      )}

      {phase === "countdown" && <div className="ag-count">{count > 0 ? count : "go"}</div>}

      {phase === "listening" && (
        <>
          <div className="ag-count">go</div>
          <div className="ag-you">{said || "j'écoute..."}</div>
          <div className="ag-row" style={{ marginTop: 12 }}>
            <button className="ag-btn ghost" onClick={() => listenerRef.current && listenerRef.current.stop()}>
              J'ai fini
            </button>
          </div>
        </>
      )}

      {phase === "typing" && (
        <>
          <input className="ag-input" value={typed} placeholder="Ta phrase en anglais" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === "Enter" && typed.trim() && judge(typed.trim())} />
          <div className="ag-row" style={{ marginTop: 10 }}>
            <button className="ag-btn" disabled={!typed.trim()} onClick={() => judge(typed.trim())}>
              Vérifier
            </button>
          </div>
        </>
      )}

      {phase === "judged" && (
        <>
          <div className="ag-item">
            <div className="ag-item-main">
              <div className="ag-tag">tu as dit</div>
              <b>{said || "rien de capté"}</b>
            </div>
          </div>
          <div className="ag-item">
            <div className="ag-item-main">
              <div className="ag-tag">cible attendue</div>
              <b className="right">{target}</b>
            </div>
          </div>
          {note ? <p className="ag-note">{note}</p> : null}
          <p className="ag-note" style={{ marginTop: 6 }}>
            Similarité des mots : {Math.round(score * 100)} %. {suggestion} C'est toi qui juges la justesse.
          </p>
          <div className="ag-row" style={{ marginTop: 10 }}>
            <button className="ag-btn good" onClick={() => onJudge(true)}>
              Validé
            </button>
            <button className="ag-btn ghost" onClick={() => onJudge(false)}>
              À retravailler
            </button>
            {canSpeak() && (
              <button className="ag-btn ghost" onClick={() => speak(target, { voiceURI: settings.voiceURI, rate: settings.speechRate })}>
                Écouter
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Écoute : dictée                                                     */
/* ------------------------------------------------------------------ */

function ListeningDrill({ settings, listening, onResult }) {
  const pool = useMemo(() => buildListeningPool(), []);
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * pool.length));
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState(null);
  const [plays, setPlays] = useState(0);
  const item = pool[idx];
  const speechOk = canSpeak();

  useEffect(() => () => cancelSpeech(), []);

  function play(slow) {
    setPlays((p) => p + 1);
    speak(item.text, { voiceURI: settings.voiceURI, rate: slow ? 0.65 : settings.speechRate });
  }

  function check() {
    const score = similarity(answer, item.text);
    setChecked({ score, diff: wordDiff(item.text, answer) });
    onResult(score);
  }

  function next() {
    let n = idx;
    while (pool.length > 1 && n === idx) n = Math.floor(Math.random() * pool.length);
    setIdx(n);
    setAnswer("");
    setChecked(null);
    setPlays(0);
  }

  const avg = listening.attempts ? Math.round((listening.scoreSum / listening.attempts) * 100) : null;

  if (!speechOk) {
    return <p className="ag-p">La synthèse vocale n'est pas disponible dans ce navigateur : ouvre l'app dans Chrome pour l'exercice d'écoute.</p>;
  }

  return (
    <>
      <p className="ag-note" style={{ marginBottom: 10 }}>
        Écoute la phrase, puis écris ce que tu as compris. {avg != null ? `Score moyen : ${avg} % sur ${listening.attempts} dictée${listening.attempts > 1 ? "s" : ""}.` : ""}
      </p>
      <div className="ag-tag">{item.source}</div>
      <div className="ag-row" style={{ margin: "12px 0" }}>
        <button className="ag-btn" onClick={() => play(false)}>
          Écouter
        </button>
        <button className="ag-btn ghost" onClick={() => play(true)}>
          Écouter lentement
        </button>
        <span className="ag-tag">{plays} écoute{plays > 1 ? "s" : ""}</span>
      </div>

      {!checked ? (
        <>
          <input className="ag-input" value={answer} placeholder="Ce que tu entends" onChange={(e) => setAnswer(e.target.value)} onKeyDown={(e) => e.key === "Enter" && answer.trim() && check()} aria-label="Ta dictée" />
          <div className="ag-row" style={{ marginTop: 10 }}>
            <button className="ag-btn" disabled={!answer.trim() || plays === 0} onClick={check}>
              Vérifier
            </button>
            <button className="ag-btn ghost" onClick={next}>
              Passer
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="ag-note ink" style={{ lineHeight: 1.9, fontSize: 16 }}>
            {checked.diff.map((w, i) => (
              <span key={i} className={w.ok ? "right" : "miss"}>
                {w.word}{" "}
              </span>
            ))}
          </p>
          <p className="ag-note">Score : {Math.round(checked.score * 100)} %. En rouge, les mots que tu n'as pas saisis.</p>
          <div className="ag-row" style={{ marginTop: 10 }}>
            <button className="ag-btn" onClick={next}>
              Phrase suivante
            </button>
            <button className="ag-btn ghost" onClick={() => play(false)}>
              Réécouter
            </button>
          </div>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Onglet Réviser                                                      */
/* ------------------------------------------------------------------ */

export default function ReviewTab({ state, persist, today, onLaunch }) {
  const [deck, setDeck] = useState("grammar");
  const [mode, setMode] = useState("translate");
  const [category, setCategory] = useState("all");
  const [domain, setDomain] = useState("all");
  const [skipped, setSkipped] = useState([]);

  const dueErrors = useMemo(
    () =>
      state.errors
        .filter((e) => e.status === "active" && e.nextReview <= today && !skipped.includes(e.id) && (category === "all" || e.category === category))
        .sort((a, b) => (b.recurrenceCount || 0) - (a.recurrenceCount || 0)),
    [state.errors, today, skipped, category]
  );
  const dueVocab = useMemo(
    () =>
      (state.profile.vocabCards || []).filter(
        (v) => v.status === "active" && v.nextReview <= today && !skipped.includes(v.id) && (domain === "all" || v.domain === domain)
      ),
    [state.profile.vocabCards, today, skipped, domain]
  );

  const pendingErrors = state.errors.filter((e) => e.status === "to_verify_live").length;
  const pendingVocab = (state.profile.vocabCards || []).filter((v) => v.status === "to_verify_live").length;
  const card = dueErrors[0];
  const vCard = dueVocab[0];

  const judgeError = (success) =>
    persist((prev) => ({
      ...prev,
      profile: bumpDay(markDay(markActivity(prev.profile, today), "review", today), today, { reviews: 1, reviewsOk: success ? 1 : 0 }),
      errors: prev.errors.map((it) => (it.id === card.id ? applySpacedReview(it, success, today) : it)),
    }));

  const judgeVocab = (success) =>
    persist((prev) => ({
      ...prev,
      profile: {
        ...bumpDay(markDay(markActivity(prev.profile, today), "review", today), today, { reviews: 1, reviewsOk: success ? 1 : 0 }),
        vocabCards: (prev.profile.vocabCards || []).map((it) => (it.id === vCard.id ? applySpacedReview(it, success, today) : it)),
      },
    }));

  const onListeningResult = (score) =>
    persist((prev) => ({
      ...prev,
      profile: { ...markActivity(prev.profile, today), listening: recordListening(prev.profile.listening, score, today) },
    }));

  const pick = (d) => {
    setDeck(d);
    setSkipped([]);
  };

  return (
    <>
    {onLaunch ? (
      <button className="ag-card ag-focus" style={{ marginTop: 14 }} onClick={() => onLaunch({ type: "daily" })}>
        <span className="ag-kicker">Dialogue du jour</span>
        <b>Parler avec Emma, de tout.</b>
        <span className="ad">Ta journée, le sport, tes loisirs, le travail : une vraie conversation à la voix, à ton niveau, avec ton bilan à la fin.</span>
        <span className="more">Commencer</span>
      </button>
    ) : null}
    <div className="ag-card">
      <div className="ag-kicker" style={{ marginBottom: 10 }}>Révisions</div>
      <div className="ag-chips" style={{ marginBottom: 14 }}>
        <button className="ag-chip" data-on={deck === "grammar" ? "1" : "0"} onClick={() => pick("grammar")}>
          Structures ({state.errors.filter((e) => e.status === "active" && e.nextReview <= today).length})
        </button>
        <button className="ag-chip" data-on={deck === "vocab" ? "1" : "0"} onClick={() => pick("vocab")}>
          Vocabulaire ({(state.profile.vocabCards || []).filter((v) => v.status === "active" && v.nextReview <= today).length})
        </button>
        <button className="ag-chip" data-on={deck === "listen" ? "1" : "0"} onClick={() => pick("listen")}>
          Écoute
        </button>
      </div>

      {deck === "grammar" && (
        <>
          <div className="ag-chips" style={{ marginBottom: 10 }}>
            <button className="ag-chip" data-on={mode === "translate" ? "1" : "0"} onClick={() => setMode("translate")}>
              Automatisation
            </button>
            <button className="ag-chip" data-on={mode === "reformulate" ? "1" : "0"} onClick={() => setMode("reformulate")}>
              Reformulation
            </button>
          </div>
          <div className="ag-chips" style={{ marginBottom: 14 }}>
            <button className="ag-chip" data-on={category === "all" ? "1" : "0"} onClick={() => setCategory("all")}>
              Toutes
            </button>
            {CATEGORY_KEYS.map((k) => (
              <button key={k} className="ag-chip" data-on={category === k ? "1" : "0"} onClick={() => setCategory(k)}>
                {CATEGORIES[k]}
              </button>
            ))}
          </div>
          {pendingErrors > 0 && (
            <div className="ag-ok">{pendingErrors} structure{pendingErrors > 1 ? "s" : ""} validée{pendingErrors > 1 ? "s" : ""} en exercice attend{pendingErrors > 1 ? "ent" : ""} une preuve réelle en conversation.</div>
          )}
          {!card ? (
            <p className="ag-p" style={{ marginBottom: 0 }}>
              Toutes les cartes de ce filtre sont à jour pour aujourd'hui. Lance une session orale ou ouvre le cours.
            </p>
          ) : (
            <>
              <div className="ag-tag">
                Reste {dueErrors.length} · {CATEGORIES[card.category]} · {card.successfulReviews || 0}/{INTERVALS.length} validations
              </div>
              <SpeakDrill
                key={`${card.id}-${mode}`}
                cue={mode === "reformulate" && card.reformulationChallenge ? card.reformulationChallenge : card.drillCueFr}
                target={mode === "reformulate" && card.reformulationChallenge ? card.drillTargetEn : card.drillTargetEn}
                note={card.note}
                settings={state.settings}
                onJudge={judgeError}
                onSkip={() => setSkipped((p) => [...p, card.id])}
              />
            </>
          )}
        </>
      )}

      {deck === "vocab" && (
        <>
          <div className="ag-chips" style={{ marginBottom: 14 }}>
            {[
              ["all", "Tous domaines"],
              ["professional", "Professionnel"],
              ["idiomatic", "Idiomatique"],
              ["everyday", "Quotidien"],
            ].map(([id, label]) => (
              <button key={id} className="ag-chip" data-on={domain === id ? "1" : "0"} onClick={() => setDomain(id)}>
                {label}
              </button>
            ))}
          </div>
          {pendingVocab > 0 && <div className="ag-ok">{pendingVocab} expression{pendingVocab > 1 ? "s" : ""} à réemployer en conversation pour être validée{pendingVocab > 1 ? "s" : ""}.</div>}
          {!vCard ? (
            <p className="ag-p" style={{ marginBottom: 0 }}>
              Aucune fiche de vocabulaire à réviser aujourd'hui. Une nouvelle expression arrive chaque jour.
            </p>
          ) : (
            <>
              <div className="ag-tag">
                Fiche {dueVocab.length} restante{dueVocab.length > 1 ? "s" : ""} · {vCard.successfulReviews || 0}/{INTERVALS.length} validations
              </div>
              <SpeakDrill
                key={vCard.id}
                cue={vCard.drillCueFr || vCard.meaningFr}
                target={vCard.word}
                note={vCard.exampleEn ? `Exemple : ${vCard.exampleEn}` : ""}
                settings={state.settings}
                onJudge={judgeVocab}
                onSkip={() => setSkipped((p) => [...p, vCard.id])}
                extra={<p className="ag-note" style={{ marginBottom: 10 }}>Dis l'expression anglaise qui correspond à cette phrase.</p>}
              />
            </>
          )}
        </>
      )}

      {deck === "listen" && <ListeningDrill settings={state.settings} listening={state.profile.listening || { attempts: 0, scoreSum: 0, recent: [] }} onResult={onListeningResult} />}
    </div>
    </>
  );
}
