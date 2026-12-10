import React, { useState, useEffect } from "react";
import { isIOS } from "../speech.js";

function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  return (
    Boolean(window.navigator && window.navigator.standalone) ||
    Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
  );
}

function isIOSSafari() {
  if (typeof navigator === "undefined" || !isIOS()) return false;
  const ua = navigator.userAgent || "";
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}

/* Guide pas-à-pas pour créer et intégrer sa clé API Gemini gratuite en 1 minute. */
export function ApiKeyGuide({ compact = false }) {
  return (
    <div className="ag-obj" style={{ marginTop: compact ? 10 : 12, marginBottom: 0 }}>
      <div className="ag-kicker gold">Comment obtenir et intégrer ta clé API Gemini (gratuit · 1 min)</div>
      <div className="ag-steps" style={{ padding: "4px 0 0" }}>
        <div className="ag-step" style={{ padding: "9px 0" }}>
          <span className="r">1</span>
          <div className="t">
            <b>Ouvre Google AI Studio</b>
            <span>Connecte-toi avec ton compte Google personnel.</span>
          </div>
          <a
            className="ag-btn sm"
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
          >
            Ouvrir
          </a>
        </div>
        <div className="ag-step" style={{ padding: "9px 0" }}>
          <span className="r">2</span>
          <div className="t">
            <b>Appuie sur « Create API key »</b>
            <span>Copie la clé générée (elle commence par AIza...).</span>
          </div>
        </div>
        <div className="ag-step" style={{ padding: "9px 0" }}>
          <span className="r">3</span>
          <div className="t">
            <b>Colle-la dans le champ ci-dessus</b>
            <span>Elle reste enregistrée uniquement sur cet appareil (si tu installes l'app sur ton écran d'accueil iPhone, recolle-la une fois dans l'app installée).</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Carte d'installation PWA universelle :
   - Sur iPhone / iPad (iOS) : guide visuel Safari (« Partager -> Sur l'écran d'accueil ») + alerte si ouvert hors Safari avec bouton Copier le lien.
   - Sur Android / Chrome : bouton natif « Installer l'application » en 1 clic via beforeinstallprompt. */
export function PwaInstallCard({ alwaysShow = false }) {
  const [installed, setInstalled] = useState(() => isStandaloneMode());
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showSteps, setShowSteps] = useState(alwaysShow);

  const apple = isIOS();
  const inSafari = isIOSSafari();

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) {
    return alwaysShow ? (
      <div className="ag-card">
        <div className="ag-kicker gold">Application installée</div>
        <p className="ag-note ink" style={{ marginTop: 6 }}>
          AGAIN tourne déjà en mode application plein écran sur ton appareil.
        </p>
      </div>
    ) : null;
  }

  if (dismissed && !alwaysShow) return null;
  if (!apple && !deferredPrompt && !alwaysShow) return null;

  async function triggerNativeInstall() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      const choice = await deferredPrompt.userChoice;
      if (choice && choice.outcome === "accepted") setInstalled(true);
    } catch {
      /* annulé */
    }
    setDeferredPrompt(null);
  }

  const CANONICAL_URL = "https://flauder.github.io/Anglais/";

  async function copyCurrentUrl() {
    const url =
      typeof window !== "undefined" && /github\.io/i.test(window.location.hostname)
        ? CANONICAL_URL
        : typeof window !== "undefined"
          ? window.location.href.split("#")[0]
          : CANONICAL_URL;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* fallback */
    }
  }

  return (
    <div className="ag-card ag-hero">
      <div className="ag-row between">
        <span className="ag-kicker gold">
          {apple ? "Installer l'application sur iPhone / iPad" : "Installer l'application sur ton téléphone"}
        </span>
        {!alwaysShow ? (
          <button
            type="button"
            className="ag-mini"
            onClick={() => setDismissed(true)}
          >
            Plus tard
          </button>
        ) : null}
      </div>

      {apple ? (
        <>
          <h2 className="ag-h" style={{ marginTop: 6 }}>
            Ajouter AGAIN sur ton écran d'accueil Apple
          </h2>
          {!inSafari ? (
            <div className="ag-alert" style={{ margin: "8px 0 10px" }}>
              Sur iPhone, Apple bloque le bouton de téléchargement automatique et impose de passer par <b>Safari</b> (ou le menu Partager). Copie le lien ci-dessous et ouvre-le dans <b>Safari</b>.
              <div className="ag-row" style={{ marginTop: 8 }}>
                <button type="button" className="ag-btn sm" onClick={copyCurrentUrl}>
                  {copied ? "Lien copié !" : "Copier le lien pour Safari"}
                </button>
              </div>
            </div>
          ) : (
            <p className="ag-note ink" style={{ marginTop: 4 }}>
              Sur Apple (iOS), il n'existe pas de bouton « Télécharger » automatique : l'installation se fait en 10 secondes depuis la barre de Safari.
            </p>
          )}

          {!showSteps && !alwaysShow ? (
            <div className="ag-row" style={{ marginTop: 10 }}>
              <button type="button" className="ag-btn sm" onClick={() => setShowSteps(true)}>
                Voir les 3 étapes sur iPhone
              </button>
            </div>
          ) : (
            <div className="ag-steps" style={{ padding: "6px 0 0" }}>
              <div className="ag-step" style={{ padding: "9px 0" }}>
                <span className="r">1</span>
                <div className="t">
                  <b>Touche l'icône Partager de Safari</b>
                  <span>Le carré avec une flèche vers le haut (en bas au centre sur iPhone, en haut à droite sur iPad).</span>
                </div>
              </div>
              <div className="ag-step" style={{ padding: "9px 0" }}>
                <span className="r">2</span>
                <div className="t">
                  <b>Fais défiler et choisis « Sur l'écran d'accueil »</b>
                  <span>(« Add to Home Screen » si ton iPhone est en anglais).</span>
                </div>
              </div>
              <div className="ag-step" style={{ padding: "9px 0" }}>
                <span className="r">3</span>
                <div className="t">
                  <b>Appuie sur « Ajouter » en haut à droite</b>
                  <span>L'icône AGAIN apparaît sur ton iPhone et s'ouvre en plein écran comme une application native.</span>
                </div>
              </div>
            </div>
          )}
        </>
      ) : deferredPrompt ? (
        <>
          <h2 className="ag-h" style={{ marginTop: 6 }}>
            Télécharger AGAIN sur ton écran d'accueil
          </h2>
          <p className="ag-note ink" style={{ marginTop: 4 }}>
            Installe l'application en plein écran pour un accès direct et hors-ligne.
          </p>
          <div className="ag-row" style={{ marginTop: 12 }}>
            <button type="button" className="ag-btn" onClick={triggerNativeInstall}>
              Installer l'application
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 className="ag-h" style={{ marginTop: 6 }}>
            Installer sur ton appareil
          </h2>
          <p className="ag-note ink" style={{ marginTop: 4 }}>
            <b>Sur iPhone / iPad :</b> ouvre ce lien dans <b>Safari</b> → icône <b>Partager</b> → <b>Sur l'écran d'accueil</b>.<br />
            <b>Sur Android (Chrome) :</b> menu <b>⋮</b> en haut à droite → <b>Ajouter à l'écran d'accueil / Installer l'application</b>.
          </p>
          <div className="ag-row" style={{ marginTop: 10 }}>
            <button type="button" className="ag-btn ghost sm" onClick={copyCurrentUrl}>
              {copied ? "Lien copié !" : "Copier l'adresse de l'application"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
