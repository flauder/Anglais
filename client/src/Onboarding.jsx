import React, { useState } from "react";
import { testApiKey } from "./gemini.js";
import { GOALS, INTERESTS } from "./scenarios.js";

/* ------------------------------------------------------------------ */
/* Première connexion : prénom, clé Gemini en quatre gestes simples,    */
/* objectifs et centres d'intérêt, puis test du son. Tout se modifie     */
/* ensuite dans Réglages.                                               */
/* ------------------------------------------------------------------ */

const KEY_URL = "https://aistudio.google.com/app/apikey";

export default function Onboarding({ settings, onDone }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(settings.userName || "");
  const [key, setKey] = useState(settings.apiKey || "");
  const [goals, setGoals] = useState(settings.goals || []);
  const [interests, setInterests] = useState(settings.interests || []);
  const [check, setCheck] = useState({ state: settings.apiKey ? "idle" : "idle", text: "" });

  const total = 4;
  const toggle = (list, setList, v) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function paste() {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setKey(t.trim());
    } catch {
      setCheck({ state: "err", text: "Collage automatique refusé : appuie longuement dans le champ puis choisis Coller." });
    }
  }

  async function verify() {
    const k = key.trim();
    if (!k) return;
    setCheck({ state: "busy", text: "Vérification..." });
    try {
      await testApiKey({ apiKey: k, model: settings.model });
      setCheck({ state: "ok", text: "Clé valide : Emma est prête à te parler." });
    } catch (e) {
      setCheck({ state: "err", text: e.message || "Cette clé ne fonctionne pas." });
    }
  }

  function finish(soundTest) {
    onDone({ userName: name.trim(), apiKey: key.trim(), goals, interests, onboarded: true }, soundTest);
  }

  const dots = (
    <div className="ag-dots" aria-hidden="true" style={{ marginTop: 18 }}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i <= step ? "on" : ""} />
      ))}
    </div>
  );

  return (
    <div className="ag-onb">
      <div className="ag-row between" style={{ marginTop: 18 }}>
        <span className="ag-logo">
          again<span>.</span>
        </span>
        {step > 0 ? (
          <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={() => setStep(step - 1)}>
            Retour
          </button>
        ) : null}
      </div>
      {dots}

      {step === 0 ? (
        <>
          <h1 className="ag-greet" style={{ marginTop: 28 }}>
            Bienvenue. <em>Comment t'appelles-tu ?</em>
          </h1>
          <p className="ag-sub">Emma, ta partenaire de conversation, t'appellera par ton prénom.</p>
          <input className="ag-onb-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ton prénom" autoComplete="given-name" aria-label="Ton prénom" />
          <button className="ag-btn ag-onb-next" disabled={!name.trim()} onClick={() => setStep(1)}>
            Continuer
          </button>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <h1 className="ag-title" style={{ marginTop: 28 }}>
            Ta clé Gemini, <em>en quatre gestes.</em>
          </h1>
          <p className="ag-sub">C'est elle qui permet à Emma de te parler et de t'analyser. Elle est gratuite avec ton compte Google et reste uniquement sur ce téléphone.</p>
          <div className="ag-onb-steps">
            <div>
              <span>1</span>
              <p>
                Ouvre Google AI Studio :
                <a className="ag-btn sm" href={KEY_URL} target="_blank" rel="noreferrer" style={{ marginTop: 8 }}>
                  Ouvrir Google AI Studio
                </a>
              </p>
            </div>
            <div>
              <span>2</span>
              <p>Connecte-toi avec ton compte Google, puis touche « Create API key » (Créer une clé API).</p>
            </div>
            <div>
              <span>3</span>
              <p>Touche l'icône de copie à côté de la clé. Elle commence par AIza.</p>
            </div>
            <div>
              <span>4</span>
              <p>Reviens ici et colle-la :</p>
            </div>
          </div>
          <div className="ag-row" style={{ gap: 8 }}>
            <input className="ag-onb-input" style={{ flex: 1, margin: 0 }} value={key} onChange={(e) => { setKey(e.target.value); setCheck({ state: "idle", text: "" }); }} placeholder="AIza..." autoComplete="off" spellCheck="false" aria-label="Clé API Gemini" />
            <button className="ag-btn ghost sm" onClick={paste}>
              Coller
            </button>
          </div>
          {check.text ? <p className={`ag-note ${check.state === "ok" ? "ok" : check.state === "err" ? "err" : ""}`} style={{ marginTop: 10 }}>{check.text}</p> : null}
          <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 14 }}>
            {check.state === "ok" ? (
              <button className="ag-btn" onClick={() => setStep(2)}>
                Continuer
              </button>
            ) : (
              <button className="ag-btn" disabled={!key.trim() || check.state === "busy"} onClick={verify}>
                {check.state === "busy" ? "Vérification..." : "Vérifier la clé"}
              </button>
            )}
            <button className="ag-linkbtn" onClick={() => setStep(2)}>
              Je le ferai plus tard (Réglages)
            </button>
          </div>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <h1 className="ag-title" style={{ marginTop: 28 }}>
            Ce qui compte <em>pour toi.</em>
          </h1>
          <p className="ag-sub">Les conversations, les jeux de rôle et les écoutes partiront de là.</p>
          <div className="ag-kicker" style={{ marginTop: 16 }}>Tu as besoin de l'anglais pour</div>
          <div className="ag-chipsel">
            {GOALS.map((g) => (
              <button key={g.id} className="ag-chip" data-on={goals.includes(g.id) ? "1" : "0"} onClick={() => toggle(goals, setGoals, g.id)}>
                {g.label}
              </button>
            ))}
          </div>
          <div className="ag-kicker" style={{ marginTop: 18 }}>Tu aimes parler de</div>
          <div className="ag-chipsel">
            {INTERESTS.map((g) => (
              <button key={g} className="ag-chip" data-on={interests.includes(g) ? "1" : "0"} onClick={() => toggle(interests, setInterests, g)}>
                {g}
              </button>
            ))}
          </div>
          <button className="ag-btn ag-onb-next" onClick={() => setStep(3)}>
            Continuer
          </button>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <h1 className="ag-title" style={{ marginTop: 28 }}>
            Dernier réglage : <em>le son.</em>
          </h1>
          <p className="ag-sub">Une minute pour vérifier que tu entends Emma, qu'elle te comprend, et que le son ne baisse pas après le micro (fréquent sur iPhone).</p>
          <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 18 }}>
            <button className="ag-btn" onClick={() => finish(true)}>
              Tester le son et le micro
            </button>
            <button className="ag-btn ghost" onClick={() => finish(false)}>
              Plus tard
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
