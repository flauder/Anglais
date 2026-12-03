/* Onglet Réviser : SRS Erreurs, SRS Vocabulaire et Dictée / Écoute active. */

import React, { useMemo, useState } from "react";
import { buildListeningPool } from "../data/content";
import { CATEGORIES, SRS_INTERVALS } from "../data/curriculum";
import { hasSpeechSynthesis, speakText } from "../lib/audio";
import { touchActivity } from "../lib/dates";
import {
  findMissingWords,
  recordListeningResult,
  reviewCard,
  similarityScore
} from "../lib/srs";
import { DrillCard } from "./DrillCard";

function ListeningDrill({ state, persist, today }) {
  const pool = useMemo(() => buildListeningPool(), []);
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * pool.length));
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);

  const item = pool[idx % pool.length];
  const canTTS = hasSpeechSynthesis();

  function play(rate) {
    speakText(item.text, { voiceURI: state.settings.voiceURI, rate });
  }

  function check() {
    if (!text.trim()) return;
    const score = similarityScore(item.text, text);
    const passed = score >= 0.8;
    const diff = findMissingWords(item.text, text);
    setResult({ score, passed, diff });
    persist((prev) => ({
      ...prev,
      profile: touchActivity(
        {
          ...prev.profile,
          listening: recordListeningResult(prev.profile.listening, item.text, score, passed, today)
        },
        today
      )
    }));
  }

  function nextItem() {
    setIdx((i) => (i + 1 + Math.floor(Math.random() * 5)) % pool.length);
    setText("");
    setResult(null);
  }

  return (
    <div className="ag-card">
      <div className="ag-kicker gold">Écoute active · {item.source}</div>
      <p className="ag-p" style={{ marginTop: 6 }}>
        Écoute la phrase anglaise sans la lire, puis écris exactement ce que tu entends.
      </p>

      <div className="ag-row" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className="ag-btn sm"
          disabled={!canTTS}
          onClick={() => play(state.settings.speechRate || 0.95)}
        >
          Écouter (1×)
        </button>
        <button
          type="button"
          className="ag-btn ghost sm"
          disabled={!canTTS}
          onClick={() => play(0.75)}
        >
          Lentement (0,75×)
        </button>
      </div>

      {!result ? (
        <>
          <textarea
            className="ag-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tape la phrase entendue..."
          />
          <div className="ag-row" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="ag-btn wide"
              disabled={!text.trim()}
              onClick={check}
            >
              Vérifier
            </button>
          </div>
        </>
      ) : (
        <div>
          <div className={result.passed ? "ag-ok" : "ag-alert"}>
            {result.passed ? "Bravo !" : "Presque."} Correspondance : {Math.round(result.score * 100)} %
          </div>
          <div className="ag-box">
            <div className="ag-box-title ok">Phrase exacte</div>
            <div style={{ fontSize: 16, lineHeight: 1.5 }}>
              {result.diff.map((tok, i) => (
                <span key={i} className={tok.hit ? "" : "miss"}>
                  {tok.word}{" "}
                </span>
              ))}
            </div>
          </div>
          <div className="ag-row" style={{ marginTop: 14 }}>
            <button type="button" className="ag-btn wide" onClick={nextItem}>
              Phrase suivante
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReviewTab({ state, persist, today }) {
  const [sub, setSub] = useState("errors"); /* errors | vocab | listen */
  const [domain, setDomain] = useState("all");
  const [skippedIds, setSkippedIds] = useState([]);

  const dueErrors = useMemo(
    () => state.errors.filter((e) => e.status === "active" && e.nextReview <= today && !skippedIds.includes(e.id)),
    [state.errors, today, skippedIds]
  );

  const dueVocab = useMemo(
    () =>
      (state.profile.vocabCards || []).filter(
        (v) =>
          v.status === "active" &&
          v.nextReview <= today &&
          !skippedIds.includes(v.id) &&
          (domain === "all" || v.domain === domain)
      ),
    [state.profile.vocabCards, today, skippedIds, domain]
  );

  const liveErrorsCount = state.errors.filter((e) => e.status === "to_verify_live").length;
  const liveVocabCount = (state.profile.vocabCards || []).filter((v) => v.status === "to_verify_live").length;

  function judgeError(id, passed) {
    persist((prev) => ({
      ...prev,
      profile: touchActivity(prev.profile, today),
      errors: prev.errors.map((e) => (e.id === id ? reviewCard(e, passed, today) : e))
    }));
  }

  function judgeVocab(id, passed) {
    persist((prev) => ({
      ...prev,
      profile: touchActivity(
        {
          ...prev.profile,
          vocabCards: (prev.profile.vocabCards || []).map((v) =>
            v.id === id ? reviewCard(v, passed, today) : v
          )
        },
        today
      )
    }));
  }

  const curErr = dueErrors[0];
  const curVoc = dueVocab[0];

  return (
    <div>
      <h1 className="ag-title">
        Réviser <em>l'essentiel</em>
      </h1>
      <p className="ag-sub">
        Répétition espacée ({SRS_INTERVALS.join(" · ")} jours), puis vérification automatique en conversation réelle.
      </p>

      <div className="ag-chips" style={{ margin: "16px 0" }}>
        <button
          type="button"
          className="ag-chip"
          data-on={sub === "errors" ? "1" : "0"}
          onClick={() => setSub("errors")}
        >
          Structures ({dueErrors.length})
        </button>
        <button
          type="button"
          className="ag-chip"
          data-on={sub === "vocab" ? "1" : "0"}
          onClick={() => setSub("vocab")}
        >
          Vocabulaire ({dueVocab.length})
        </button>
        <button
          type="button"
          className="ag-chip"
          data-on={sub === "listen" ? "1" : "0"}
          onClick={() => setSub("listen")}
        >
          Écoute
        </button>
      </div>

      {sub === "errors" && (
        <>
          {curErr ? (
            <DrillCard
              cue={curErr.drillCueFr || curErr.correctText}
              target={curErr.drillTargetEn || curErr.correctText}
              note={curErr.note}
              settings={state.settings}
              onJudge={(ok) => judgeError(curErr.id, ok)}
              onSkip={() => setSkippedIds((s) => [...s, curErr.id])}
              extra={
                <div className="ag-row between" style={{ marginBottom: 8 }}>
                  <span className="ag-tag">{CATEGORIES[curErr.category] || curErr.category}</span>
                  <span className="ag-tag">
                    Étape {curErr.successfulReviews || 0} / {SRS_INTERVALS.length}
                  </span>
                </div>
              }
            />
          ) : (
            <div className="ag-card ag-center">
              <div className="ag-count">✓</div>
              <div className="ag-h" style={{ marginTop: 8 }}>
                Aucune structure due aujourd'hui
              </div>
              <p className="ag-p">
                {liveErrorsCount > 0
                  ? `${liveErrorsCount} structure${liveErrorsCount > 1 ? "s sont" : " est"} en attente de validation en conversation réelle.`
                  : "Lance une séance ou une histoire pour découvrir de nouveaux points à travailler."}
              </p>
            </div>
          )}
        </>
      )}

      {sub === "vocab" && (
        <>
          <div className="ag-chips" style={{ marginBottom: 12 }}>
            {[
              ["all", "Tous"],
              ["professional", "Pro"],
              ["everyday", "Quotidien"],
              ["idiomatic", "Idiomes"]
            ].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className="ag-chip"
                data-on={domain === k ? "1" : "0"}
                onClick={() => setDomain(k)}
              >
                {lbl}
              </button>
            ))}
          </div>

          {curVoc ? (
            <DrillCard
              cue={curVoc.drillCueFr || curVoc.meaningFr}
              target={curVoc.word}
              note={curVoc.exampleEn ? `Exemple : ${curVoc.exampleEn}` : ""}
              settings={state.settings}
              onJudge={(ok) => judgeVocab(curVoc.id, ok)}
              onSkip={() => setSkippedIds((s) => [...s, curVoc.id])}
              extra={
                <div className="ag-row between" style={{ marginBottom: 8 }}>
                  <span className="ag-tag">{curVoc.meaningFr}</span>
                  <span className="ag-tag">
                    Étape {curVoc.successfulReviews || 0} / {SRS_INTERVALS.length}
                  </span>
                </div>
              }
            />
          ) : (
            <div className="ag-card ag-center">
              <div className="ag-count">✓</div>
              <div className="ag-h" style={{ marginTop: 8 }}>
                Vocabulaire à jour
              </div>
              <p className="ag-p">
                {liveVocabCount > 0
                  ? `${liveVocabCount} expression${liveVocabCount > 1 ? "s" : ""} prête${liveVocabCount > 1 ? "s" : ""} à être réutilisée${liveVocabCount > 1 ? "s" : ""} en conversation.`
                  : "Chaque séance et chaque mot du jour enrichissent ton paquet."}
              </p>
            </div>
          )}
        </>
      )}

      {sub === "listen" && <ListeningDrill state={state} persist={persist} today={today} />}
    </div>
  );
}
