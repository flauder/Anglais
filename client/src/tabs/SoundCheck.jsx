import React, { useState, useEffect, useRef } from "react";
import { canSpeak, speak, cancelSpeech, listEnglishVoices, getSR, listen, needsRecorder, recordTurn, unlockAudio, isIOS, hasAudioSession, speechErrorMessage } from "../speech.js";
import { transcribeWav } from "../gemini.js";
import { similarity } from "../pedagogy.js";

/* ------------------------------------------------------------------ */
/* Test du son et du micro, dans les conditions réelles de l'app :     */
/* 1. la voix du coach s'entend-elle ? 2. le micro capte-t-il et la    */
/* phrase est-elle bien comprise ? 3. après le micro, le son revient-il */
/* au même volume ? (le défaut connu de l'iPhone)                      */
/* ------------------------------------------------------------------ */

const PHRASE_COACH = "Hello Xavier. This is your English coach. Can you hear me clearly?";
const PHRASE_USER = "I would like to book a meeting room for Thursday morning.";

export function soundTips({ ios, step, issue }) {
  if (step === "speaker") {
    return ios
      ? [
          "Monte le volume pendant que la phrase est lue : les boutons latéraux règlent alors le bon volume.",
          "Vérifie que le mode silencieux est coupé (bouton sur le côté, ou Centre de contrôle).",
          "Si des écouteurs Bluetooth sont connectés, le son part dedans : déconnecte-les ou mets-les.",
          "Aucune voix anglaise ? Réglages, Accessibilité, Contenu énoncé, Voix, Anglais : télécharge une voix, puis relance le test.",
        ]
      : [
          "Monte le volume pendant que la phrase est lue (volume multimédia).",
          "Vérifie qu'aucun casque Bluetooth n'est connecté sans que tu le saches.",
          "Aucune voix anglaise ? Dans les paramètres du téléphone, cherche « synthèse vocale » et installe les données vocales anglaises de Google.",
        ];
  }
  if (step === "mic") {
    if (issue === "not-allowed") {
      return ios
        ? ["Réglages, Safari, Micro : choisis Autoriser.", "Ou dans Safari : bouton aA à gauche de l'adresse, Réglages du site web, Micro, Autoriser."]
        : ["Touche l'icône à gauche de l'adresse, Autorisations, Micro : Autoriser.", "Puis recharge la page."];
    }
    if (issue === "quiet") return ["Parle à 20 cm du téléphone, face au micro (en bas de l'appareil).", "Retire la coque si elle couvre le micro, et évite les pièces bruyantes."];
    if (issue === "transcription") return ["La transcription passe par Gemini sur iPhone : vérifie ta clé dans Réglages (bouton Tester la clé).", "Vérifie ta connexion internet."];
    if (issue === "understood") return ["Articule un peu plus lentement, sans t'arrêter au milieu de la phrase.", "Si les mots reconnus sont très éloignés, essaie avec des écouteurs à micro."];
    return ["Recommence le test en parlant juste après le signal."];
  }
  return ios
    ? [
        "L'application remet désormais le son sur le haut-parleur après chaque prise de parole.",
        hasAudioSession() ? "Si c'est encore faible : verrouille puis déverrouille l'écran, ou utilise des écouteurs (le problème disparaît avec un casque)." : "Ton iPhone ne permet pas à l'app de corriger ce routage : mets à jour iOS, ou utilise des écouteurs.",
      ]
    : ["Si le son baisse après le micro, utilise des écouteurs ou augmente le volume pendant la lecture."];
}

export default function SoundCheck({ state, persist, today, onClose }) {
  const s = state.settings;
  const ios = isIOS();
  const recorder = needsRecorder();
  const [step, setStep] = useState("intro");
  const [voices, setVoices] = useState(listEnglishVoices().length);
  const [speaker, setSpeaker] = useState(null);
  const [mic, setMic] = useState(null); // { ok, issue, transcript, score, peak }
  const [after, setAfter] = useState(null);
  const [level, setLevel] = useState(0);
  const [live, setLive] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const peakRef = useRef(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const t = setTimeout(() => setVoices(listEnglishVoices().length), 800);
    return () => {
      alive.current = false;
      clearTimeout(t);
      if (ref.current) ref.current.stop();
      cancelSpeech();
    };
  }, []);

  function playCoach() {
    unlockAudio();
    speak(PHRASE_COACH, { voiceURI: s.voiceURI, rate: s.speechRate || 0.95 });
    setTimeout(() => alive.current && setVoices(listEnglishVoices().length), 600);
  }

  async function testMic() {
    setBusy(true);
    setMic(null);
    setLive("");
    setLevel(0);
    peakRef.current = 0;
    cancelSpeech();
    if (navigator.vibrate) navigator.vibrate(25);
    let transcript = "";
    let issue = null;
    if (recorder || !getSR()) {
      unlockAudio();
      const rec = recordTurn({
        silenceMs: 1600,
        noSpeechMs: 8000,
        maxMs: 15000,
        onLevel: (r) => {
          peakRef.current = Math.max(peakRef.current, r);
          if (alive.current) setLevel(Math.min(1, r * 8));
        },
      });
      ref.current = rec;
      const got = await rec.promise;
      ref.current = null;
      if (got.error) issue = got.error === "not-allowed" ? "not-allowed" : "capture";
      else if (!got.wavBase64) issue = peakRef.current < 0.02 ? "quiet" : "capture";
      else {
        setLive("Transcription...");
        try {
          transcript = await transcribeWav({ apiKey: s.apiKey, model: s.model, wavBase64: got.wavBase64 });
        } catch {
          issue = "transcription";
        }
      }
    } else {
      const l = listen({ lang: s.recognitionLang, silenceMs: 1600, noSpeechMs: 8000, maxMs: 15000, onPartial: (t) => alive.current && setLive(t) });
      ref.current = l;
      const r = await l.promise;
      ref.current = null;
      if (r.error) issue = r.error === "not-allowed" ? "not-allowed" : "capture";
      transcript = r.transcript || "";
      if (!issue && !transcript) issue = "quiet";
    }
    if (!alive.current) return;
    const score = transcript ? Math.round(similarity(transcript, PHRASE_USER) * 100) : 0;
    if (!issue && score < 60) issue = "understood";
    setMic({ ok: !issue, issue, transcript, score, peak: Math.round(peakRef.current * 1000) / 1000 });
    setLive(transcript);
    setBusy(false);
  }

  function finish(afterOk) {
    setAfter(afterOk);
    persist((prev) => ({
      ...prev,
      settings: { ...prev.settings, soundCheck: { date: today, speaker: Boolean(speaker), mic: Boolean(mic && mic.ok), afterMic: afterOk, ios } },
    }));
    setStep("result");
  }

  const header = (
    <div className="ag-row between" style={{ marginTop: 14 }}>
      <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={onClose}>
        Retour
      </button>
      <span className="ag-kicker">Son et micro</span>
    </div>
  );

  const Tips = ({ list }) => (
    <div className="ag-goals" style={{ marginTop: 10 }}>
      <div className="ag-kicker">À faire</div>
      {list.map((t, k) => (
        <p key={k}>
          <span>{k + 1}</span>
          {t}
        </p>
      ))}
    </div>
  );

  if (step === "intro") {
    return (
      <div>
        {header}
        <h1 className="ag-title" style={{ marginTop: 16 }}>
          Vérifions le son <em>et ta voix.</em>
        </h1>
        <p className="ag-sub">Trois essais, une minute : la voix du coach, ton micro, puis le son après le micro. C'est ce dernier point qui pose souvent problème sur iPhone.</p>
        <div className="ag-card">
          <p className="ag-note ink" style={{ margin: 0 }}>
            Appareil : {ios ? "iPhone ou iPad" : "Android ou ordinateur"}. Voix anglaises disponibles : {voices || "aucune détectée pour l'instant"}. Écoute de ta voix : {recorder ? "enregistrement puis transcription par Gemini" : getSR() ? "reconnaissance vocale du téléphone" : "non disponible"}.
          </p>
        </div>
        {!canSpeak() ? <div className="ag-alert">Ce navigateur ne sait pas lire de voix : ouvre l'application dans Chrome (Android) ou Safari (iPhone).</div> : null}
        <button className="ag-btn" style={{ width: "100%", marginTop: 14 }} onClick={() => { setStep("speaker"); playCoach(); }}>
          Commencer
        </button>
      </div>
    );
  }

  if (step === "speaker") {
    return (
      <div>
        {header}
        <div className="ag-kicker" style={{ marginTop: 18 }}>1 sur 3 · Haut-parleur</div>
        <h1 className="ag-title" style={{ marginTop: 6 }}>Entends-tu le coach ?</h1>
        <p className="ag-you" style={{ marginTop: 8 }}>{PHRASE_COACH}</p>
        <button className="ag-btn ghost" style={{ marginTop: 10 }} onClick={playCoach}>
          Réécouter
        </button>
        {speaker === false ? <Tips list={soundTips({ ios, step: "speaker" })} /> : null}
        <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 14 }}>
          <button className="ag-btn" onClick={() => { setSpeaker(true); setStep("mic"); }}>
            Oui, clairement
          </button>
          <button className="ag-btn ghost" onClick={() => setSpeaker(false)}>
            Non, ou trop faible
          </button>
          {speaker === false ? (
            <button className="ag-linkbtn" onClick={() => setStep("mic")}>
              Passer au micro quand même
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (step === "mic") {
    return (
      <div>
        {header}
        <div className="ag-kicker" style={{ marginTop: 18 }}>2 sur 3 · Micro</div>
        <h1 className="ag-title" style={{ marginTop: 6 }}>Lis cette phrase à voix haute.</h1>
        <p className="ag-you" style={{ marginTop: 8 }}>{PHRASE_USER}</p>
        {recorder ? (
          <div className="ag-meter" aria-label="Niveau du micro">
            <i style={{ width: `${Math.round(level * 100)}%` }} />
          </div>
        ) : null}
        {busy || live ? <p className="ag-note ink" style={{ marginTop: 10 }}>{busy && !live ? "Je t'écoute..." : `Compris : ${live}`}</p> : null}
        {mic ? (
          mic.ok ? (
            <p className="ag-p" style={{ color: "var(--ok)" }}>Micro et compréhension OK : {mic.score} % de la phrase reconnue.</p>
          ) : (
            <>
              <div className="ag-alert">
                {mic.issue === "not-allowed"
                  ? "Le micro est bloqué pour ce site."
                  : mic.issue === "quiet"
                    ? "Je n'ai rien entendu, ou le son était trop faible."
                    : mic.issue === "transcription"
                      ? "Le son a été enregistré, mais la transcription a échoué."
                      : mic.issue === "understood"
                        ? `Ta voix est captée, mais seulement ${mic.score} % de la phrase a été reconnue.`
                        : speechErrorMessage(mic.issue)}
              </div>
              <Tips list={soundTips({ ios, step: "mic", issue: mic.issue })} />
            </>
          )
        ) : null}
        <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 14 }}>
          {busy ? (
            <button className="ag-btn" onClick={() => ref.current && ref.current.stop()}>
              J'ai fini
            </button>
          ) : (
            <button className={mic && mic.ok ? "ag-btn ghost" : "ag-btn"} onClick={testMic}>
              {mic ? "Recommencer" : "Parler"}
            </button>
          )}
          {mic && !busy ? (
            <button className={mic.ok ? "ag-btn" : "ag-btn ghost"} onClick={() => { setStep("after"); playCoach(); }}>
              Étape suivante
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (step === "after") {
    return (
      <div>
        {header}
        <div className="ag-kicker" style={{ marginTop: 18 }}>3 sur 3 · Son après le micro</div>
        <h1 className="ag-title" style={{ marginTop: 6 }}>Le coach est-il aussi fort qu'au début ?</h1>
        <p className="ag-sub">Sur iPhone, l'ouverture du micro peut renvoyer le son vers l'écouteur du haut : la voix paraît alors très faible.</p>
        <button className="ag-btn ghost" style={{ marginTop: 10 }} onClick={playCoach}>
          Réécouter
        </button>
        <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 14 }}>
          <button className="ag-btn" onClick={() => finish(true)}>
            Oui, même volume
          </button>
          <button className="ag-btn ghost" onClick={() => finish(false)}>
            Non, plus faible
          </button>
        </div>
      </div>
    );
  }

  const rows = [
    { label: "Voix du coach", ok: speaker === true, tips: soundTips({ ios, step: "speaker" }) },
    { label: "Micro et compréhension", ok: Boolean(mic && mic.ok), tips: soundTips({ ios, step: "mic", issue: mic ? mic.issue : null }) },
    { label: "Son après le micro", ok: after === true, tips: soundTips({ ios, step: "after" }) },
  ];
  const allOk = rows.every((r) => r.ok);
  return (
    <div>
      {header}
      <h1 className="ag-title" style={{ marginTop: 16 }}>
        {allOk ? (
          <>
            Tout fonctionne, <em>tu peux parler.</em>
          </>
        ) : (
          <>
            Un réglage <em>à faire.</em>
          </>
        )}
      </h1>
      <div className="ag-metrics" style={{ marginTop: 12 }}>
        {rows.map((r) => (
          <div className="ag-metric" key={r.label} data-s={r.ok ? "ok" : "low"}>
            <span className="dot" />
            <span className="lb">{r.label}</span>
            <b style={{ fontSize: 15 }}>{r.ok ? "OK" : "À régler"}</b>
          </div>
        ))}
      </div>
      {rows
        .filter((r) => !r.ok)
        .map((r) => (
          <div key={r.label}>
            <div className="ag-kicker gold" style={{ marginTop: 16 }}>{r.label}</div>
            <Tips list={r.tips} />
          </div>
        ))}
      <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 16 }}>
        {!allOk ? (
          <button className="ag-btn ghost" onClick={() => { setSpeaker(null); setMic(null); setAfter(null); setStep("speaker"); playCoach(); }}>
            Refaire le test
          </button>
        ) : null}
        <button className="ag-btn" onClick={onClose}>
          Terminer
        </button>
      </div>
    </div>
  );
}
