import React, { useRef, useState, useEffect } from "react";
import { COACH_PERSONAS, DEFAULT_SETTINGS, SCHEMA_VERSION, buildInitialState, migrateState, toLocalISO, validateImportedState } from "../pedagogy.js";
import { MODELS, callGemini } from "../gemini.js";
import { listEnglishVoices, canSpeak, getSR, speak, unlockAudio, isIOS } from "../speech.js";
import { GOALS, INTERESTS } from "../scenarios.js";
import { ApiKeyGuide, PwaInstallCard } from "../components/SetupGuides.jsx";

function reminderDates(time) {
  const [h, m] = String(time || "08:30").split(":").map((x) => parseInt(x, 10) || 0);
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(h, m, 0, 0);
  const e = new Date(d.getTime() + 15 * 60000);
  const f = (x) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, "0")}${String(x.getDate()).padStart(2, "0")}T${String(x.getHours()).padStart(2, "0")}${String(x.getMinutes()).padStart(2, "0")}00`;
  return [f(d), f(e)];
}

function googleCalendarLink(time) {
  const [a, b] = reminderDates(time);
  const url = typeof window !== "undefined" ? window.location.href.split("#")[0] : "";
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: "Anglais : 15 minutes",
    details: `Ouvre l'application : ${url}`,
    dates: `${a}/${b}`,
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris",
    recur: "RRULE:FREQ=DAILY",
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

function downloadIcs(time) {
  const [a, b] = reminderDates(time);
  const url = window.location.href.split("#")[0];
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//again//FR", "BEGIN:VEVENT",
    `UID:again-${Date.now()}@local`, `DTSTAMP:${a}`, `DTSTART:${a}`, `DTEND:${b}`, "RRULE:FREQ=DAILY",
    "SUMMARY:Anglais : 15 minutes", `DESCRIPTION:Ouvre l'application : ${url}`, `URL:${url}`,
    "BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:Anglais", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  if (isIOS()) {
    // Sur iOS Safari / PWA, data:text/calendar ouvre directement l'ajout natif au Calendrier Apple sans erreur 404 blob:
    window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
    return;
  }
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a2 = document.createElement("a");
  a2.href = URL.createObjectURL(blob);
  a2.download = "rappel-anglais.ics";
  document.body.appendChild(a2);
  a2.click();
  document.body.removeChild(a2);
  setTimeout(() => URL.revokeObjectURL(a2.href), 5000);
}

export default function SettingsTab({ state, persist, today }) {
  const [voices, setVoices] = useState(() => listEnglishVoices());
  const [testing, setTesting] = useState(false);
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef(null);
  const s = state.settings;

  useEffect(() => {
    if (!canSpeak()) return undefined;
    const load = () => setVoices(listEnglishVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);

  const set = (patch) => persist((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));

  async function testKey() {
    setTesting(true);
    setMsg({ kind: "", text: "" });
    try {
      const reply = await callGemini({
        apiKey: s.apiKey,
        model: s.model,
        system: "Reply with the single word READY.",
        contents: [{ role: "user", parts: [{ text: "Ping" }] }],
        temperature: 0,
      });
      setMsg({ kind: "ok", text: `Connexion Gemini opérationnelle (${reply.slice(0, 20)}).` });
    } catch (e) {
      setMsg({ kind: "err", text: e.message || "Échec du test." });
    } finally {
      setTesting(false);
    }
  }

  async function exportJSON() {
    const safe = { ...state, schema_version: SCHEMA_VERSION, settings: { ...state.settings, apiKey: "" }, exported_at: new Date().toISOString() };
    const filename = `anglais-sauvegarde-${toLocalISO()}.json`;
    const jsonStr = JSON.stringify(safe, null, 2);
    if (isIOS() && typeof navigator !== "undefined" && navigator.share) {
      try {
        const file = new File([jsonStr], filename, { type: "application/json" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: "Sauvegarde anglais" });
          set({ lastExportAt: toLocalISO() });
          setMsg({ kind: "ok", text: "Sauvegarde enregistrée (sans ta clé API)." });
          return;
        }
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
    }
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    set({ lastExportAt: toLocalISO() });
    setMsg({ kind: "ok", text: "Sauvegarde exportée (sans ta clé API)." });
  }

  /* Envoi direct de la sauvegarde vers Drive, mail ou messagerie via le menu de partage du téléphone. */
  const canShareFile = (() => {
    try {
      return typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [new File(["{}"], "t.json", { type: "application/json" })] });
    } catch {
      return false;
    }
  })();

  async function shareJSON() {
    const safe = { ...state, schema_version: SCHEMA_VERSION, settings: { ...state.settings, apiKey: "" }, exported_at: new Date().toISOString() };
    const file = new File([JSON.stringify(safe)], `anglais-sauvegarde-${toLocalISO()}.json`, { type: "application/json" });
    try {
      await navigator.share({ files: [file], title: "Sauvegarde anglais" });
      set({ lastExportAt: toLocalISO() });
      setMsg({ kind: "ok", text: "Sauvegarde envoyée (sans ta clé API)." });
    } catch (e) {
      if (e && e.name !== "AbortError") setMsg({ kind: "err", text: "Partage impossible : utilise Exporter." });
    }
  }

  function importJSON(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        validateImportedState(parsed, state.profile, today);
        const migrated = migrateState(parsed, today);
        persist((prev) => ({ ...migrated, settings: { ...migrated.settings, apiKey: prev.settings.apiKey } }));
        setMsg({ kind: "ok", text: `Sauvegarde importée : ${migrated.sessions.length} séances, ${migrated.errors.length} règles, ${(migrated.profile.vocabCards || []).length} fiches.` });
      } catch (err) {
        setMsg({ kind: "err", text: err.message || "Fichier JSON invalide." });
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  }

  function reset() {
    const key = state.settings.apiKey;
    const fresh = buildInitialState(today);
    persist({ ...fresh, settings: { ...fresh.settings, apiKey: key } });
    setConfirmReset(false);
    setMsg({ kind: "ok", text: "Progression réinitialisée. Ta clé API est conservée." });
  }

  const [showKey, setShowKey] = useState(false);

  return (
    <>
      {msg.text ? <div className={msg.kind === "err" ? "ag-alert" : "ag-ok"}>{msg.text}</div> : null}

      <PwaInstallCard alwaysShow />

      <div className="ag-card">
        <div className="ag-row between">
          <h2 className="ag-h" style={{ marginBottom: 0 }}>Connexion Gemini</h2>
          <span className="ag-pill">{s.apiKey ? "Clé enregistrée" : "Clé manquante"}</span>
        </div>
        <label className="ag-field" style={{ marginTop: 12 }}>
          <span>Clé API Gemini</span>
          <div className="ag-row">
            <input
              type={showKey ? "text" : "password"}
              style={{ flex: 1, minWidth: 170 }}
              autoComplete="off"
              value={s.apiKey}
              placeholder="Colle ici ta clé AIza..."
              onChange={(e) => set({ apiKey: e.target.value.trim() })}
            />
            {s.apiKey ? (
              <button type="button" className="ag-btn ghost sm" onClick={() => setShowKey((v) => !v)}>
                {showKey ? "Masquer" : "Voir"}
              </button>
            ) : null}
          </div>
        </label>
        <label className="ag-field">
          <span>Modèle</span>
          <select value={s.model} onChange={(e) => set({ model: e.target.value })}>
            {[...new Set([s.model, ...MODELS])].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <div className="ag-row">
          <button className="ag-btn" disabled={testing || !s.apiKey} onClick={testKey}>
            {testing ? "Vérification..." : "Vérifier ma clé"}
          </button>
          <a
            className="ag-btn ghost"
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
          >
            Créer une clé gratuite
          </a>
        </div>

        <ApiKeyGuide />

        <p className="ag-note" style={{ marginTop: 10 }}>
          Sécurité : ta clé reste stockée uniquement dans la mémoire locale de cet appareil et n'est jamais envoyée ailleurs qu'à Google Gemini.
        </p>
      </div>

      <div className="ag-card">
        <h2 className="ag-h">Ton profil</h2>
        <p className="ag-note">Les jeux de rôle, l'écoute du jour et les exemples s'appuient sur ces choix.</p>
        <div className="ag-field" style={{ marginTop: 12 }}>
          <span>Pour quoi tu as besoin de l'anglais</span>
          <div className="ag-chipsel">
            {GOALS.map((g) => {
              const on = (s.goals || []).includes(g.id);
              return (
                <button key={g.id} className="ag-chip" data-on={on ? "1" : "0"} onClick={() => set({ goals: on ? (s.goals || []).filter((x) => x !== g.id) : [...(s.goals || []), g.id] })}>
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="ag-field" style={{ marginTop: 12 }}>
          <span>Tes centres d'intérêt</span>
          <div className="ag-chipsel">
            {INTERESTS.map((g) => {
              const on = (s.interests || []).includes(g);
              return (
                <button key={g} className="ag-chip" data-on={on ? "1" : "0"} onClick={() => set({ interests: on ? (s.interests || []).filter((x) => x !== g) : [...(s.interests || []), g] })}>
                  {g}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="ag-card">
        <h2 className="ag-h">Rappel quotidien</h2>
        <p className="ag-note">Un rendez-vous de 15 minutes chaque jour dans ton agenda, avec le lien vers l'application.</p>
        <label className="ag-field" style={{ marginTop: 12 }}>
          <span>Heure</span>
          <input type="time" value={s.reminderTime || "08:30"} onChange={(e) => set({ reminderTime: e.target.value })} />
        </label>
        <div className="ag-row" style={{ marginTop: 10 }}>
          <a className="ag-btn" href={googleCalendarLink(s.reminderTime)} target="_blank" rel="noreferrer">
            Ajouter à Google Agenda
          </a>
          <button className="ag-btn ghost" onClick={() => downloadIcs(s.reminderTime)}>
            Fichier agenda (.ics)
          </button>
        </div>
      </div>

      <div className="ag-card">
        <h2 className="ag-h">Apparence</h2>
        <label className="ag-field">
          <span>Thème</span>
          <select value={s.theme || "auto"} onChange={(e) => set({ theme: e.target.value })}>
            <option value="auto">Automatique (suit ton téléphone)</option>
            <option value="light">Clair</option>
            <option value="dark">Sombre</option>
          </select>
        </label>
        <label className="ag-field">
          <span>Prénom affiché</span>
          <input type="text" value={s.userName || ""} placeholder="Ton prénom" onChange={(e) => set({ userName: e.target.value })} />
        </label>
      </div>

      <div className="ag-card">
        <h2 className="ag-h">Objectifs</h2>
        <label className="ag-field">
          <span>Niveau visé</span>
          <select value={s.targetLevel} onChange={(e) => set({ targetLevel: e.target.value })}>
            <option value="B1+">B1+</option>
            <option value="B2">B2</option>
            <option value="B2+">B2+</option>
            <option value="C1">C1</option>
          </select>
        </label>
        <label className="ag-field">
          <span>Objectif quotidien : {s.dailyGoalMin} min</span>
          <input type="range" min="5" max="60" step="5" value={s.dailyGoalMin} onChange={(e) => set({ dailyGoalMin: Number(e.target.value) })} />
        </label>
      </div>

      <div className="ag-card">
        <h2 className="ag-h">Coach et séances</h2>
        <label className="ag-field">
          <span>Posture du coach</span>
          <select value={s.personaId} onChange={(e) => set({ personaId: e.target.value })}>
            {COACH_PERSONAS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="ag-field">
          <span>Correction pendant l'échange</span>
          <select value={s.correctionMode} onChange={(e) => set({ correctionMode: e.target.value })}>
            <option value="deferred">Différée (bilan en fin de séance)</option>
            <option value="immediate">Immédiate (reformulation discrète)</option>
          </select>
        </label>
        <label className="ag-field">
          <span>Longueur d'une séance : {s.sessionTurns} échanges</span>
          <input type="range" min="4" max="20" step="1" value={s.sessionTurns} onChange={(e) => set({ sessionTurns: Number(e.target.value) })} />
        </label>
      </div>

      <div className="ag-card">
        <h2 className="ag-h">Voix et son</h2>
        {isIOS() ? (
          <div className="ag-obj" style={{ marginBottom: 12 }}>
            <div className="ag-kicker gold">Son sur iPhone / iPad</div>
            <p className="ag-note ink" style={{ marginTop: 4 }}>
              Si le son paraît faible ou muet sur Apple : monte le volume <b>pendant</b> qu'une phrase est lue et désactive le mode Silencieux si nécessaire. Pour une voix ultra-naturelle : Réglages iPhone → Accessibilité → Contenu énoncé → Voix → Anglais → télécharge <b>Samantha (Améliorée)</b> ou <b>Daniel (Améliorée)</b>.
            </p>
          </div>
        ) : !getSR() ? (
          <p className="ag-note" style={{ marginBottom: 10 }}>La reconnaissance vocale directe n'est pas disponible dans ce navigateur : le micro passe par la transcription Gemini.</p>
        ) : null}
        <div className="ag-row" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className="ag-btn"
            onClick={() => {
              unlockAudio();
              setVoices(listEnglishVoices());
              speak("Hello! Sound is active and working clearly on your device.", {
                voiceURI: s.voiceURI,
                rate: s.speechRate || 0.95,
              });
            }}
          >
            Tester et activer le son
          </button>
        </div>
        <label className="ag-field">
          <span>Accent reconnu</span>
          <select value={s.recognitionLang} onChange={(e) => set({ recognitionLang: e.target.value })}>
            <option value="en-US">Anglais (États-Unis)</option>
            <option value="en-GB">Anglais (Royaume-Uni)</option>
          </select>
        </label>
        <label className="ag-field">
          <span>Voix du coach</span>
          <select value={s.voiceURI} onChange={(e) => set({ voiceURI: e.target.value })}>
            <option value="">Automatique (meilleure voix détectée)</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </label>
        <label className="ag-field">
          <span>Vitesse de la voix : {Number(s.speechRate).toFixed(2)}</span>
          <input type="range" min="0.6" max="1.2" step="0.05" value={s.speechRate} onChange={(e) => set({ speechRate: Number(e.target.value) })} />
        </label>
        <label className="ag-field">
          <span>Silence avant la fin de ma réponse : {(s.silenceMs / 1000).toFixed(1)} s</span>
          <input type="range" min="1200" max="4000" step="200" value={s.silenceMs} onChange={(e) => set({ silenceMs: Number(e.target.value) })} />
        </label>
        <label className="ag-check">
          <input type="checkbox" checked={Boolean(s.hideAiText)} onChange={(e) => set({ hideAiText: e.target.checked })} />
          <span>Masquer le texte du coach pendant l'écoute (compréhension orale)</span>
        </label>
      </div>

      <div className="ag-card">
        <h2 className="ag-h">Sauvegarde (schéma v{SCHEMA_VERSION})</h2>
        <p className="ag-tag" style={{ marginBottom: 8 }}>{s.lastExportAt ? `Dernier export : ${s.lastExportAt}` : "Jamais exporté"}</p>
        <p className="ag-p">
          Ta progression est stockée dans ce navigateur. Vider les données du site l'efface : exporte de temps en temps un fichier, qui se réimporte sur n'importe quel appareil et dans les versions suivantes.
        </p>
        <div className="ag-row">
          {canShareFile ? (
            <button className="ag-btn" onClick={shareJSON}>
              Envoyer vers Drive
            </button>
          ) : null}
          <button className="ag-btn ghost" onClick={exportJSON}>
            Exporter
          </button>
          <button className="ag-btn ghost" onClick={() => fileRef.current && fileRef.current.click()}>
            Importer
          </button>
          <input ref={fileRef} type="file" accept="application/json" style={{ display: "none" }} onChange={importJSON} />
        </div>
        <div style={{ marginTop: 16 }}>
          {!confirmReset ? (
            <button className="ag-btn ghost sm" onClick={() => setConfirmReset(true)}>
              Réinitialiser la progression
            </button>
          ) : (
            <div className="ag-row">
              <span className="ag-note ink">Tout effacer, sauf la clé API ?</span>
              <button className="ag-btn stop sm" onClick={reset}>
                Oui, effacer
              </button>
              <button className="ag-btn ghost sm" onClick={() => setConfirmReset(false)}>
                Annuler
              </button>
            </div>
          )}
        </div>
        <p className="ag-tag" style={{ marginTop: 14 }}>
          Réglages par défaut : modèle {DEFAULT_SETTINGS.model}
        </p>
      </div>
    </>
  );
}
