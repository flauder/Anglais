import React, { useState, useMemo } from "react";
import { canSpeak, speak } from "../speech.js";
import {
  TOPIC_CATEGORIES,
  CONVERSATION_TOPICS,
  buildCustomTopic,
  buildTopicConversationConfig,
} from "../conversationTopics.js";
import { describeTheta, ensureAbility, overallTheta, challengeLevel } from "../ability.js";

export default function TopicCatalog({ state, today, isMainTab = false, onClose, onStartTopic }) {
  const [cat, setCat] = useState("all");
  const [customText, setCustomText] = useState("");
  const [selected, setSelected] = useState(null);

  const ab = useMemo(() => ensureAbility(state.profile, today).ability, [state.profile, today]);
  const measured = useMemo(() => describeTheta(overallTheta(ab)).level, [ab]);
  const target = useMemo(() => challengeLevel(ab.domains.speaking.theta, null), [ab]);

  const filtered = useMemo(
    () => (cat === "all" ? CONVERSATION_TOPICS : CONVERSATION_TOPICS.filter((t) => t.category === cat)),
    [cat]
  );

  function openCustom() {
    const t = buildCustomTopic(customText);
    if (!t) return;
    setSelected(t);
    setCustomText("");
  }

  function launchSelected(topic) {
    const cfg = buildTopicConversationConfig(topic, state.profile, today);
    onStartTopic(topic, cfg);
  }

  /* ---- Fiche de préparation rapide du cours de conversation ---- */
  if (selected) {
    const cfg = buildTopicConversationConfig(selected, state.profile, today);
    return (
      <div>
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={() => setSelected(null)}>
            Tous les sujets
          </button>
          <span className="ag-pill">Calibré {cfg.targetLevel}</span>
        </div>

        <div className="ag-kicker gold" style={{ marginTop: 16 }}>
          Cours en conversation orale · Niveau {cfg.measuredLevel} → {cfg.targetLevel}
        </div>
        <h1 className="ag-title" style={{ marginTop: 6 }}>
          {selected.title}
        </h1>
        <p className="ag-sub">{selected.subtitleFr}</p>

        {/* Expressions et structures du cours à placer pendant la discussion */}
        <div className="ag-card" style={{ marginTop: 14 }}>
          <div className="ag-kicker gold">Expressions clés à placer dans l'échange</div>
          <div className="ag-chipsel" style={{ marginTop: 8 }}>
            {(selected.vocab || []).map((w) => (
              <button
                key={w}
                type="button"
                className="ag-chip"
                style={{ minHeight: 34, padding: "6px 12px", fontSize: 13 }}
                onClick={() => canSpeak() && speak(w, { voiceURI: state.settings.voiceURI, rate: state.settings.speechRate })}
                title="Écouter la prononciation"
              >
                {w}
              </button>
            ))}
          </div>
          {canSpeak() ? <p className="ag-note" style={{ marginTop: 6 }}>Touche une expression pour l'écouter avant de parler.</p> : null}

          <div className="ag-kicker gold" style={{ marginTop: 14 }}>Tournures structurantes</div>
          <div className="ag-frames" style={{ marginTop: 4 }}>
            {(selected.structures || []).map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        </div>

        {selected.starterEn ? (
          <div className="ag-pair" style={{ marginTop: 10 }}>
            <div className="ag-row between">
              <span className="tag">Première question du coach</span>
              {canSpeak() ? (
                <button
                  className="ag-btn ghost sm"
                  onClick={() => speak(selected.starterEn, { voiceURI: state.settings.voiceURI, rate: state.settings.speechRate })}
                >
                  Écouter
                </button>
              ) : null}
            </div>
            <div className="now" style={{ marginTop: 6 }}>“{selected.starterEn}”</div>
          </div>
        ) : null}

        <div className="ag-goals">
          <div className="ag-kicker">Déroulement du cours oral</div>
          {cfg.objectives.map((o, idx) => (
            <p key={idx}>
              <span>{idx + 1}</span>
              {o}
            </p>
          ))}
        </div>

        <button className="ag-btn wide" style={{ marginTop: 16 }} onClick={() => launchSelected(selected)}>
          Démarrer la conversation orale
        </button>
      </div>
    );
  }

  /* ---- Catalogue de tous les sujets + sujet libre ---- */
  return (
    <div>
      {!isMainTab && onClose ? (
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={onClose}>
            Retour
          </button>
          <span className="ag-kicker">Discussion orale · {target}</span>
        </div>
      ) : (
        <div className="ag-kicker gold" style={{ marginTop: 14 }}>
          Discussion orale avec le coach · Niveau {target}
        </div>
      )}

      <h1 className="ag-title" style={{ marginTop: 8 }}>
        Choisis un sujet, <em>on discute à voix haute.</em>
      </h1>
      <p className="ag-sub">
        On échange librement en anglais sur le sujet choisi. À la fin de la discussion, le coach te dresse un compte rendu complet : ce que tu as bien fait, ce qui n'allait pas et comment le dire naturellement.
      </p>

      {/* Sujet 100 % libre */}
      <div className="ag-card ag-hero" style={{ marginTop: 14 }}>
        <div className="ag-kicker gold">Ton propre sujet (illimité)</div>
        <p className="ag-note ink" style={{ marginTop: 4 }}>
          Envie de parler d'une réunion demain, d'un match, d'une actualité ou d'un projet précis ?
        </p>
        <div className="ag-row" style={{ marginTop: 10 }}>
          <input
            className="ag-input"
            style={{ flex: 1, minWidth: 180, padding: "10px 12px" }}
            value={customText}
            placeholder="Ex. Préparer mon point budget Q1, Le dernier GP de F1..."
            onChange={(e) => setCustomText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && customText.trim() && openCustom()}
          />
          <button className="ag-btn sm" disabled={!customText.trim()} onClick={openCustom}>
            Préparer
          </button>
        </div>
      </div>

      {/* Catégories de sujets */}
      <div className="ag-chips" style={{ margin: "12px 0" }}>
        <button className="ag-chip" data-on={cat === "all" ? "1" : "0"} onClick={() => setCat("all")}>
          Tous ({CONVERSATION_TOPICS.length})
        </button>
        {TOPIC_CATEGORIES.map((c) => (
          <button key={c.id} className="ag-chip" data-on={cat === c.id ? "1" : "0"} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      {filtered.map((t) => {
        const catObj = TOPIC_CATEGORIES.find((c) => c.id === t.category);
        return (
          <button key={t.id} className="ag-unit" onClick={() => setSelected(t)}>
            <div className="top">
              <span>{catObj ? catObj.label : "Sujet"}</span>
              <span>Cours oral · {target}</span>
            </div>
            <div className="nm">{t.title}</div>
            <div className="gl">{t.subtitleFr}</div>
            <div className="gl" style={{ color: "var(--gold)", marginTop: 4 }}>
              Expressions : {t.vocab.slice(0, 3).join(" · ")}
            </div>
          </button>
        );
      })}
    </div>
  );
}
