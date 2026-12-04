/* Onglet Réglages : Gemini, Voix/Micro, Push-to-Talk, Prononciation audio, Synchro GitHub Gist privé, Export/Import. */

import React, { useEffect, useRef, useState } from "react";
import { CEFR_LEVELS, PERSONAS } from "../data/curriculum";
import { hasSpeechSynthesis, listEnglishVoices, speakText, unlockAudio } from "../lib/audio";
import { callGemini, GEMINI_MODELS } from "../lib/gemini";
import { pullStateFromGist, pushStateToGist } from "../lib/gistSync";
import {
  createInitialState,
  DEFAULT_SETTINGS,
  normalizeState,
  sanitizeImportData,
  stripSecretsForExport
} from "../lib/state";

export function SettingsTab({ state, persist, today }) {
  const s = state.settings;
  const [voices, setVoices] = useState(() => listEnglishVoices());
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!hasSpeechSynthesis()) return;
    const load = () => setVoices(listEnglishVoices());
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, []);

  function update(patch) {
    persist((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }

  async function testKey() {
    setTesting(true);
    setStatus(null);
    try {
      const reply = await callGemini({
        apiKey: s.apiKey,
        model: s.model,
        system: "Reply with the single word READY.",
        contents: [{ role: "user", parts: [{ text: "Ping" }] }],
        temperature: 0
      });
      setStatus({ ok: true, text: `Connexion Gemini opérationnelle (${reply.slice(0, 20)}).` });
    } catch (e) {
      setStatus({ ok: false, text: e.message || "Échec du test." });
    } finally {
      setTesting(false);
    }
  }

  function exportJson() {
    const clean = stripSecretsForExport(state);
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `again-sauvegarde-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    update({ lastExportAt: today });
    setStatus({ ok: true, text: "Sauvegarde exportée (sans tes clés secrètes)." });
  }

  function importJson(ev) {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result || ""));
        const clean = sanitizeImportData(raw, state.profile, today);
        persist((prev) =>
          normalizeState(
            {
              ...clean,
              settings: {
                ...prev.settings,
                ...clean.settings,
                apiKey: prev.settings.apiKey,
                gistToken: prev.settings.gistToken,
                gistId: prev.settings.gistId || clean.settings.gistId || ""
              }
            },
            today
          )
        );
        setStatus({ ok: true, text: "Sauvegarde importée avec succès." });
      } catch (e) {
        setStatus({ ok: false, text: e.message || "Import impossible." });
      }
    };
    reader.readAsText(file);
  }

  async function cloudPush() {
    setSyncing(true);
    setSyncStatus(null);
    try {
      const res = await pushStateToGist({
        token: s.gistToken,
        gistId: s.gistId,
        state
      });
      update({
        gistId: res.gistId,
        lastCloudSyncAt: res.updatedAt,
        lastExportAt: today
      });
      setSyncStatus({
        ok: true,
        text: `Sauvegardé dans le Gist privé (${res.gistId.slice(0, 8)}…).`
      });
    } catch (e) {
      setSyncStatus({ ok: false, text: e.message || "Échec de la sauvegarde cloud." });
    } finally {
      setSyncing(false);
    }
  }

  async function cloudPull() {
    setSyncing(true);
    setSyncStatus(null);
    try {
      const { raw, updatedAt } = await pullStateFromGist({
        token: s.gistToken,
        gistId: s.gistId
      });
      const clean = sanitizeImportData(raw, state.profile, today);
      persist((prev) =>
        normalizeState(
          {
            ...clean,
            settings: {
              ...prev.settings,
              ...clean.settings,
              apiKey: prev.settings.apiKey,
              gistToken: prev.settings.gistToken,
              gistId: prev.settings.gistId,
              lastCloudSyncAt: updatedAt
            }
          },
          today
        )
      );
      setSyncStatus({ ok: true, text: "Progression restaurée depuis ton Gist privé." });
    } catch (e) {
      setSyncStatus({ ok: false, text: e.message || "Échec de la restauration cloud." });
    } finally {
      setSyncing(false);
    }
  }

  function resetAll() {
    if (!window.confirm("Réinitialiser toute ta progression ? Tes clés API/GitHub seront conservées.")) {
      return;
    }
    const fresh = createInitialState(today);
    persist({
      ...fresh,
      settings: {
        ...fresh.settings,
        apiKey: s.apiKey,
        gistToken: s.gistToken,
        gistId: s.gistId
      }
    });
    setStatus({ ok: true, text: "Progression réinitialisée." });
  }

  const models = [...new Set([s.model, ...GEMINI_MODELS].filter(Boolean))];

  return (
    <div>
      <h1 className="ag-title">
        <em>Réglages</em>
      </h1>

      {status && <div className={status.ok ? "ag-ok" : "ag-alert"}>{status.text}</div>}

      {/* Gemini API */}
      <div className="ag-card" style={{ marginTop: 14 }}>
        <div className="ag-kicker gold" style={{ marginBottom: 10 }}>
          Intelligence Gemini
        </div>
        <label className="ag-field">
          <span>Clé API Gemini (Google AI Studio)</span>
          <input
            type="password"
            autoComplete="off"
            value={s.apiKey}
            placeholder="AIza..."
            onChange={(e) => update({ apiKey: e.target.value.trim() })}
          />
        </label>

        <label className="ag-field">
          <span>Modèle</span>
          <select value={s.model} onChange={(e) => update({ model: e.target.value })}>
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>

        <div className="ag-row between">
          <button
            type="button"
            className="ag-btn ghost sm"
            disabled={testing || !s.apiKey}
            onClick={testKey}
          >
            {testing ? "Test en cours..." : "Tester la clé"}
          </button>
          <span className="ag-note">Par défaut : {DEFAULT_SETTINGS.model}</span>
        </div>
      </div>

      {/* Voix & Confort oral */}
      <div className="ag-card">
        <div className="ag-kicker gold" style={{ marginBottom: 10 }}>
          Voix, micro & confort oral
        </div>

        <label className="ag-check">
          <input
            type="checkbox"
            checked={!!s.pushToTalk}
            onChange={(e) => update({ pushToTalk: e.target.checked })}
          />
          <span>
            <b>Mode Push-to-Talk</b> — ne coupe jamais sur silence, tu valides avec « J'ai fini »
          </span>
        </label>

        <label className="ag-check">
          <input
            type="checkbox"
            checked={!!s.audioPronunciation}
            onChange={(e) => update({ audioPronunciation: e.target.checked })}
          />
          <span>
            <b>Audio & prononciation Gemini</b> — active la réécoute A/B de ta prise et les conseils de prononciation
          </span>
        </label>

        <label className="ag-check">
          <input
            type="checkbox"
            checked={!!s.hideAiText}
            onChange={(e) => update({ hideAiText: e.target.checked })}
          />
          <span>Masquer le texte du coach pendant la conversation (écoute pure)</span>
        </label>

        <label className="ag-field">
          <span>Voix de synthèse anglaise</span>
          <select value={s.voiceURI} onChange={(e) => update({ voiceURI: e.target.value })}>
            <option value="">Automatique (en-GB / en-US)</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </label>

        {hasSpeechSynthesis() && (
          <div className="ag-row" style={{ marginBottom: 14 }}>
            <button
              type="button"
              className="ag-btn ghost sm"
              onClick={() => {
                unlockAudio();
                speakText("Hello! Your speaker is working clearly.", {
                  voiceURI: s.voiceURI,
                  rate: s.speechRate
                });
              }}
            >
              Tester le son
            </button>
          </div>
        )}

        <label className="ag-field">
          <span>Vitesse de lecture : {Number(s.speechRate).toFixed(2)}×</span>
          <input
            type="range"
            min="0.75"
            max="1.2"
            step="0.05"
            value={s.speechRate}
            onChange={(e) => update({ speechRate: Number(e.target.value) })}
          />
        </label>

        <label className="ag-field">
          <span>Accent reconnu (SpeechRecognition)</span>
          <select
            value={s.recognitionLang}
            onChange={(e) => update({ recognitionLang: e.target.value })}
          >
            <option value="en-US">Anglais américain (en-US)</option>
            <option value="en-GB">Anglais britannique (en-GB)</option>
          </select>
        </label>

        {!s.pushToTalk && (
          <label className="ag-field">
            <span>Délai de silence avant envoi : {(s.silenceMs / 1000).toFixed(1)} s</span>
            <input
              type="range"
              min="1200"
              max="4500"
              step="200"
              value={s.silenceMs}
              onChange={(e) => update({ silenceMs: Number(e.target.value) })}
            />
          </label>
        )}
      </div>

      {/* Coach & Profil */}
      <div className="ag-card">
        <div className="ag-kicker gold" style={{ marginBottom: 10 }}>
          Coach & profil
        </div>

        <label className="ag-field">
          <span>Prénom</span>
          <input
            value={s.userName}
            onChange={(e) => update({ userName: e.target.value })}
            placeholder="Ton prénom"
          />
        </label>

        <label className="ag-field">
          <span>Style d'interlocuteur</span>
          <select value={s.personaId} onChange={(e) => update({ personaId: e.target.value })}>
            {PERSONAS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="ag-field">
          <span>Correction pendant le dialogue</span>
          <select
            value={s.correctionMode}
            onChange={(e) => update({ correctionMode: e.target.value })}
          >
            <option value="deferred">En fin de séance (fluide)</option>
            <option value="immediate">Reformulation courte en direct</option>
          </select>
        </label>

        <label className="ag-field">
          <span>Tours par séance : {s.sessionTurns}</span>
          <input
            type="range"
            min="4"
            max="16"
            step="1"
            value={s.sessionTurns}
            onChange={(e) => update({ sessionTurns: Number(e.target.value) })}
          />
        </label>

        <label className="ag-field">
          <span>Objectif quotidien : {s.dailyGoalMin} min</span>
          <input
            type="range"
            min="5"
            max="45"
            step="5"
            value={s.dailyGoalMin}
            onChange={(e) => update({ dailyGoalMin: Number(e.target.value) })}
          />
        </label>

        <label className="ag-field">
          <span>Niveau cible</span>
          <select value={s.targetLevel} onChange={(e) => update({ targetLevel: e.target.value })}>
            {CEFR_LEVELS.map((lv) => (
              <option key={lv} value={lv}>
                {lv}
              </option>
            ))}
          </select>
        </label>

        <label className="ag-field">
          <span>Thème visuel</span>
          <select value={s.theme} onChange={(e) => update({ theme: e.target.value })}>
            <option value="auto">Automatique (système)</option>
            <option value="light">Clair (papier)</option>
            <option value="dark">Sombre (forêt)</option>
          </select>
        </label>
      </div>

      {/* Synchro cloud GitHub Gist privé */}
      <div className="ag-card">
        <div className="ag-kicker gold" style={{ marginBottom: 6 }}>
          Synchro cloud (GitHub Gist privé)
        </div>
        <p className="ag-p">
          Sauvegarde ta progression entre téléphone et ordinateur dans un Gist privé sur ton compte GitHub. Tes clés secrètes ne sont jamais envoyées dans le Gist.
        </p>

        {syncStatus && (
          <div className={syncStatus.ok ? "ag-ok" : "ag-alert"}>{syncStatus.text}</div>
        )}

        <label className="ag-field">
          <span>Token GitHub (scope « gist » uniquement)</span>
          <input
            type="password"
            autoComplete="off"
            value={s.gistToken}
            placeholder="ghp_... ou github_pat_..."
            onChange={(e) => update({ gistToken: e.target.value.trim() })}
          />
        </label>

        <label className="ag-field">
          <span>ID du Gist (laissé vide → créé automatiquement)</span>
          <input
            value={s.gistId}
            placeholder="Ex. a1b2c3d4e5f6..."
            onChange={(e) => update({ gistId: e.target.value.trim() })}
          />
        </label>

        <label className="ag-check">
          <input
            type="checkbox"
            checked={!!s.gistAutoSync}
            onChange={(e) => update({ gistAutoSync: e.target.checked })}
          />
          <span>Synchroniser automatiquement après chaque séance</span>
        </label>

        <div className="ag-row">
          <button
            type="button"
            className="ag-btn sm"
            disabled={syncing || !s.gistToken}
            onClick={cloudPush}
          >
            {syncing ? "..." : "Sauvegarder sur GitHub"}
          </button>
          <button
            type="button"
            className="ag-btn ghost sm"
            disabled={syncing || !s.gistToken || !s.gistId}
            onClick={cloudPull}
          >
            Restaurer depuis GitHub
          </button>
        </div>

        {s.lastCloudSyncAt && (
          <div className="ag-note" style={{ marginTop: 10 }}>
            Dernière synchro : {new Date(s.lastCloudSyncAt).toLocaleString("fr-FR")}
          </div>
        )}
      </div>

      {/* Sauvegarde locale & Reset */}
      <div className="ag-card">
        <div className="ag-kicker gold" style={{ marginBottom: 10 }}>
          Sauvegarde locale
        </div>
        <div className="ag-row">
          <button type="button" className="ag-btn ghost sm" onClick={exportJson}>
            Exporter JSON
          </button>
          <button
            type="button"
            className="ag-btn ghost sm"
            onClick={() => fileRef.current && fileRef.current.click()}
          >
            Importer JSON
          </button>
          <button type="button" className="ag-btn stop sm" onClick={resetAll}>
            Réinitialiser
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={importJson}
        />
        <div className="ag-note" style={{ marginTop: 12 }}>
          AGAIN V14 · Progression stockée localement (et synchronisable via Gist privé).
        </div>
      </div>
    </div>
  );
}
