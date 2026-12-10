import React, { useState, useMemo } from "react";
import {
  TOPIC_CATEGORIES,
  CONVERSATION_STYLES,
  BAND_META,
  selectTopicsForLevel,
  buildCustomTopic,
  buildTopicConversationConfig,
} from "../conversationTopics.js";
import { generateTopicsForLearner } from "../gemini.js";
import { buildWeaknessProfile } from "../weakness.js";
import { unlockAudio } from "../speech.js";

export default function TopicCatalog({ state, today, isMainTab = false, onClose, onStartTopic }) {
  const [cat, setCat] = useState("all");
  const [styleId, setStyleId] = useState("friendly");
  const [showOtherLevels, setShowOtherLevels] = useState(false);
  const [customText, setCustomText] = useState("");
  const [genTopics, setGenTopics] = useState([]);
  const [genLoading, setGenLoading] = useState(false);
  const [genErr, setGenErr] = useState("");

  const settings = state.settings || {};
  const hasKey = Boolean(String(settings.apiKey || "").trim());

  const selection = useMemo(
    () => selectTopicsForLevel(state.profile, today, cat),
    [state.profile, today, cat]
  );

  const recommended = useMemo(() => {
    const base = selection.topics.filter((t) => t.recommended);
    return cat === "all" ? [...genTopics, ...base] : base;
  }, [selection.topics, genTopics, cat]);

  const otherLevels = useMemo(
    () => selection.topics.filter((t) => !t.recommended),
    [selection.topics]
  );

  function launchNow(topic) {
    unlockAudio();
    const cfg = buildTopicConversationConfig(topic, state.profile, today, styleId);
    onStartTopic(topic, cfg);
  }

  function launchCustom() {
    const t = buildCustomTopic(customText, selection.measuredLevel);
    if (!t) return;
    setCustomText("");
    launchNow(t);
  }

  async function generateFreshTopics() {
    if (!hasKey || genLoading) return;
    setGenLoading(true);
    setGenErr("");
    try {
      const weak = buildWeaknessProfile({
        sessions: state.sessions,
        errors: state.errors,
        vocabCards: state.profile.vocabCards || [],
        pronunciation: state.profile.pronunciation || [],
      });
      const fresh = await generateTopicsForLearner({
        apiKey: settings.apiKey,
        model: settings.model,
        measuredLevel: selection.measuredLevel,
        targetLevel: selection.targetLevel,
        band: selection.userBand,
        interests: settings.interests || [],
        goals: settings.goals || [],
        weakSummary: weak.top.slice(0, 3).map((w) => w.title).join(", "),
      });
      setGenTopics(fresh);
      setCat("all");
    } catch (e) {
      setGenErr(e.message || "Impossible de générer de nouvelles thématiques.");
    } finally {
      setGenLoading(false);
    }
  }

  return (
    <div>
      {!isMainTab && onClose ? (
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={onClose}>
            Retour
          </button>
          <span className="ag-kicker">Discussion interactive · {selection.targetLevel}</span>
        </div>
      ) : (
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <span className="ag-kicker gold">Discussion interactive adaptée à ton niveau</span>
          <span className="ag-pill">{selection.measuredLevel} → {selection.targetLevel}</span>
        </div>
      )}

      <h1 className="ag-title" style={{ marginTop: 8 }}>
        On discute vraiment, <em>à ton niveau.</em>
      </h1>
      <p className="ag-sub">
        Thématiques calibrées pour <b>{selection.bandLabel.toLowerCase()}</b>. Tu échanges en direct avec lui (réécoute, aide en 1 clic si un mot t'échappe, micro-corrections au fil de l'eau) et tu reçois ton compte rendu à la fin.
      </p>

      {/* Posture d'échange du partenaire */}
      <div className="ag-card" style={{ marginTop: 14, padding: 14 }}>
        <div className="ag-kicker">Ton d'échange avec lui</div>
        <div className="ag-chips" style={{ marginTop: 8 }}>
          {CONVERSATION_STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              className="ag-chip"
              data-on={styleId === st.id ? "1" : "0"}
              onClick={() => setStyleId(st.id)}
            >
              {st.label}
            </button>
          ))}
        </div>
        <p className="ag-note" style={{ marginTop: 6 }}>
          {(CONVERSATION_STYLES.find((s) => s.id === styleId) || CONVERSATION_STYLES[0]).descFr}.
        </p>
      </div>

      {/* Lancer un sujet libre en 1 clic */}
      <div className="ag-card ag-hero">
        <div className="ag-kicker gold">Parler de ton propre sujet maintenant</div>
        <div className="ag-row" style={{ marginTop: 8 }}>
          <input
            className="ag-input"
            style={{ flex: 1, minWidth: 170, padding: "10px 12px" }}
            value={customText}
            placeholder="Ex. Mon point projet de demain, Une actu, Mes vacances..."
            onChange={(e) => setCustomText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && customText.trim() && launchCustom()}
          />
          <button className="ag-btn sm" disabled={!customText.trim()} onClick={launchCustom}>
            Discuter
          </button>
        </div>
      </div>

      {/* Bouton de génération de thématiques fraîches sur mesure */}
      {hasKey ? (
        <div style={{ marginBottom: 12 }}>
          <button
            type="button"
            className="ag-btn ghost wide"
            disabled={genLoading}
            onClick={generateFreshTopics}
          >
            {genLoading
              ? `Création de 4 sujets pour ton niveau ${selection.targetLevel}...`
              : `Proposer 4 nouveaux sujets sur mesure (niveau ${selection.targetLevel})`}
          </button>
          {genErr ? <div className="ag-alert" style={{ marginTop: 8 }}>{genErr}</div> : null}
        </div>
      ) : null}

      {/* Filtre par thématique */}
      <div className="ag-chips" style={{ margin: "10px 0 14px" }}>
        <button className="ag-chip" data-on={cat === "all" ? "1" : "0"} onClick={() => setCat("all")}>
          Pour mon niveau ({recommended.length})
        </button>
        {TOPIC_CATEGORIES.map((c) => (
          <button key={c.id} className="ag-chip" data-on={cat === c.id ? "1" : "0"} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      {/* Thématiques calibrées sur le niveau de l'utilisateur : 1 clic = la discussion démarre */}
      {recommended.map((t) => {
        const catObj = TOPIC_CATEGORIES.find((c) => c.id === t.category);
        return (
          <button key={t.id} className="ag-unit cur" onClick={() => launchNow(t)}>
            <div className="top">
              <span>{t.generated ? "Sur mesure pour toi" : catObj ? catObj.label : "Sujet"}</span>
              <span>Adapté {selection.targetLevel} · Lancer</span>
            </div>
            <div className="nm">{t.title}</div>
            <div className="gl">{t.subtitleFr}</div>
            {t.starterEn ? (
              <div className="gl" style={{ color: "var(--ink)", fontStyle: "italic", marginTop: 5 }}>
                “{t.starterEn}”
              </div>
            ) : null}
          </button>
        );
      })}

      {/* Accès optionnel aux thématiques des autres niveaux */}
      {otherLevels.length > 0 ? (
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="ag-linkbtn"
            onClick={() => setShowOtherLevels((v) => !v)}
          >
            {showOtherLevels
              ? "Masquer les sujets des autres niveaux"
              : `Voir aussi ${otherLevels.length} sujets d'autres paliers (plus simples ou plus avancés)`}
          </button>
          {showOtherLevels
            ? otherLevels.map((t) => (
                <button key={t.id} className="ag-unit" onClick={() => launchNow(t)}>
                  <div className="top">
                    <span>{(BAND_META[t.band] || {}).label || t.band}</span>
                    <span>Lancer</span>
                  </div>
                  <div className="nm">{t.title}</div>
                  <div className="gl">{t.subtitleFr}</div>
                </button>
              ))
            : null}
        </div>
      ) : null}
    </div>
  );
}
