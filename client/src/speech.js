import { mergeSpeech } from "./pedagogy.js";

/* ------------------------------------------------------------------ */
/* Synthèse vocale (le coach parle) — optimisée Apple iOS & Android    */
/* ------------------------------------------------------------------ */

export const getSR = () =>
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition || null : null;

export const canSpeak = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";

const AC = () => (typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext || null : null);

export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const canRecord = () =>
  typeof navigator !== "undefined" && Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && AC());

/* À privilégier quand la reconnaissance native est absente ou peu fiable (iOS PWA / Safari). */
export const needsRecorder = () => canRecord() && (isIOS() || !getSR());

let sharedCtx = null;
let ttsUnlocked = false;
/* Référence globale indispensable sur iOS Safari : sans elle, WebKit détruit
   l'objet SpeechSynthesisUtterance pendant la lecture (coupure au bout de 2 s). */
let activeUtterance = null;
let cachedVoices = [];

function refreshVoices() {
  if (!canSpeak()) return [];
  const list = window.speechSynthesis.getVoices() || [];
  if (list.length) cachedVoices = list;
  return cachedVoices;
}

if (typeof window !== "undefined" && canSpeak()) {
  refreshVoices();
  try {
    window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
  } catch {
    /* certains WebKit anciens n'ont pas addEventListener sur speechSynthesis */
  }
}

/* Force iOS à sortir du canal « Sonnerie » (coupé par le bouton silencieux) pour
   basculer sur le canal « Média / Lecture » et déverrouille speechSynthesis au 1er toucher. */
export function unlockAudio() {
  try {
    if (typeof navigator !== "undefined" && navigator.audioSession && navigator.audioSession.type !== "play-and-record") {
      try {
        navigator.audioSession.type = "playback";
      } catch {
        /* non pris en charge */
      }
    }
    const Ctor = AC();
    if (Ctor) {
      if (!sharedCtx || sharedCtx.state === "closed") sharedCtx = new Ctor();
      if (sharedCtx.state === "suspended") sharedCtx.resume();
      const buf = sharedCtx.createBuffer(1, 1, 22050);
      const src = sharedCtx.createBufferSource();
      src.buffer = buf;
      src.connect(sharedCtx.destination);
      src.start(0);
    }
    if (!ttsUnlocked && canSpeak()) {
      ttsUnlocked = true;
      const synth = window.speechSynthesis;
      if (synth.paused) synth.resume();
      const warm = new window.SpeechSynthesisUtterance(" ");
      warm.volume = 0.01;
      warm.rate = 2;
      warm.lang = "en-US";
      synth.speak(warm);
    }
  } catch {
    /* sans effet */
  }
}

/* Auto-déverrouillage au tout premier toucher sur l'écran (iPhone / iPad). */
if (typeof window !== "undefined") {
  const onceUnlock = () => {
    unlockAudio();
    refreshVoices();
    window.removeEventListener("touchstart", onceUnlock, true);
    window.removeEventListener("pointerdown", onceUnlock, true);
    window.removeEventListener("click", onceUnlock, true);
  };
  window.addEventListener("touchstart", onceUnlock, true);
  window.addEventListener("pointerdown", onceUnlock, true);
  window.addEventListener("click", onceUnlock, true);
}

/* Choisit une voix naturelle de haute qualité (évite les voix robotiques d'iOS comme Albert, Bad News, Fred). */
const PREFERRED_EN_NAMES = ["Samantha", "Daniel", "Karen", "Moira", "Arthur", "Martha", "Serena", "Aaron", "Nicky", "Google UK English", "Google US English"];
const PREFERRED_FR_NAMES = ["Thomas", "Amelie", "Amélie", "Audrey", "Aurelie", "Aurélie", "Marie", "Google français"];
const NOVELTY_RE = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Fred|Good News|Hysterical|Jester|Junior|Organ|Princess|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox/i;

function pickBestVoice(voices, { fr = false, voiceURI = "" } = {}) {
  if (!voices || !voices.length) return null;
  if (!fr && voiceURI) {
    const exact = voices.find((v) => v.voiceURI === voiceURI);
    if (exact) return exact;
  }
  const pool = voices.filter((v) => (fr ? /^fr/i.test(v.lang) : /^en/i.test(v.lang)) && !NOVELTY_RE.test(v.name));
  if (!pool.length) return voices.find((v) => (fr ? /^fr/i.test(v.lang) : /^en/i.test(v.lang))) || null;

  // Priorité 1 : voix Enhanced / Premium d'Apple ou Natural
  const enhanced = pool.find((v) => /Enhanced|Premium|Natural/i.test(v.name));
  if (enhanced) return enhanced;

  // Priorité 2 : voix Apple/Google reconnues pour leur clarté
  const prefs = fr ? PREFERRED_FR_NAMES : PREFERRED_EN_NAMES;
  for (const name of prefs) {
    const hit = pool.find((v) => v.name && v.name.toLowerCase().includes(name.toLowerCase()));
    if (hit) return hit;
  }

  // Priorité 3 : en-GB / en-US localService
  if (!fr) {
    return (
      pool.find((v) => /en[-_](GB|US)/i.test(v.lang) && v.localService) ||
      pool.find((v) => /en[-_](GB|US)/i.test(v.lang)) ||
      pool[0]
    );
  }
  return pool.find((v) => /fr[-_]FR/i.test(v.lang)) || pool[0];
}

export function listEnglishVoices() {
  return refreshVoices().filter((v) => /^en/i.test(v.lang) && !NOVELTY_RE.test(v.name));
}

export function cancelSpeech() {
  activeUtterance = null;
  try {
    if (canSpeak()) window.speechSynthesis.cancel();
  } catch {
    /* rien à annuler */
  }
}

/* Lecture vocale synchrone (exigé par iOS Safari pour conserver le jeton d'activation audio),
   avec libération propre du micro et protection anti-pause WebKit. */
export function speak(text, { voiceURI = "", rate = 0.95, lang = "en" } = {}) {
  return new Promise((resolve) => {
    if (!canSpeak() || !text) return resolve(false);
    const synth = window.speechSynthesis;
    let finished = false;
    let keepAlive = null;

    const done = (ok) => {
      if (finished) return;
      finished = true;
      clearTimeout(safety);
      if (keepAlive) clearInterval(keepAlive);
      activeUtterance = null;
      resolve(ok);
    };

    const safety = setTimeout(() => done(false), Math.max(6000, String(text).length * 115 + 4500));

    try {
      // Sur iOS, repasser l'audioSession en playback après le micro restaure le haut-parleur principal (fort et clair)
      if (isIOS()) {
        if (typeof navigator !== "undefined" && navigator.audioSession) {
          try {
            navigator.audioSession.type = "playback";
          } catch {
            /* ignore */
          }
        }
        if (sharedCtx && sharedCtx.state === "running") {
          sharedCtx.suspend().catch(() => {});
        }
      }

      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
      if (synth.paused) {
        synth.resume();
      }

      const voices = refreshVoices();
      const utterance = new window.SpeechSynthesisUtterance(String(text));
      activeUtterance = utterance; // empêche le garbage collector iOS de couper la phrase

      const fr = lang === "fr";
      const chosen = pickBestVoice(voices, { fr, voiceURI });
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      } else {
        utterance.lang = fr ? "fr-FR" : "en-US";
      }
      utterance.volume = 1;
      utterance.rate = Math.max(0.6, Math.min(1.3, Number(rate) || 0.95));
      utterance.onend = () => done(true);
      utterance.onerror = () => done(false);

      // Sur iOS, un léger délai de 40 ms est nécessaire UNIQUEMENT si on vient d'annuler une lecture en cours ;
      // sinon on appelle synth.speak() de façon strictement synchrone dans le geste utilisateur.
      const launch = () => {
        if (finished) return;
        try {
          if (synth.paused) synth.resume();
          synth.speak(utterance);
        } catch {
          done(false);
        }
      };

      if (isIOS() && synth.speaking) setTimeout(launch, 45);
      else launch();

      // Garde-fou WebKit : sur les textes longs (> 12 s), Safari met parfois speechSynthesis en pause
      keepAlive = setInterval(() => {
        if (finished) return;
        try {
          if (synth.paused) synth.resume();
        } catch {
          /* ignore */
        }
      }, 3000);
    } catch {
      done(false);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Reconnaissance vocale (Android / Chrome Desktop)                    */
/* ------------------------------------------------------------------ */

const FATAL_ERRORS = ["not-allowed", "service-not-allowed", "audio-capture", "network", "language-not-supported"];

export function speechErrorMessage(code) {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Le micro est bloqué. Autorise-le dans les réglages du site, ou passe en mode écrit.";
    case "audio-capture":
      return "Aucun micro détecté. Vérifie qu'aucune autre application ne l'utilise, ou passe en mode écrit.";
    case "network":
      return "La reconnaissance vocale a besoin d'une connexion internet. Vérifie ton réseau, ou passe en mode écrit.";
    case "language-not-supported":
      return "Cette langue n'est pas disponible pour la reconnaissance vocale sur cet appareil.";
    default:
      return "La reconnaissance vocale a échoué. Tu peux passer en mode écrit.";
  }
}

export function listen({
  lang = "en-US",
  silenceMs = 2200,
  noSpeechMs = 12000,
  maxMs = 45000,
  onPartial,
  onFirstWord,
} = {}) {
  const SR = getSR();
  if (!SR) {
    return {
      promise: Promise.resolve({ transcript: "", latencyMs: null, durationMs: 0, reason: "unsupported", error: "unsupported" }),
      stop: () => {},
    };
  }

  let base = "";
  let instFinal = "";
  let instInterim = "";
  let firstWordAt = null;
  let lastResultAt = null;
  let settled = false;
  let active = null;
  let silenceT = null;
  let noSpeechT = null;
  let hardT = null;
  let restartT = null;
  const startedAt = performance.now();
  let resolvePromise;
  const promise = new Promise((resolve) => {
    resolvePromise = resolve;
  });

  const current = () => mergeSpeech(base, `${instFinal} ${instInterim}`.trim());
  const clearTimers = () => {
    clearTimeout(silenceT);
    clearTimeout(noSpeechT);
    clearTimeout(hardT);
    clearTimeout(restartT);
  };

  const finish = (reason, error) => {
    if (settled) return;
    settled = true;
    clearTimers();
    const transcript = current();
    try {
      if (active) active.abort();
    } catch {
      /* déjà arrêtée */
    }
    resolvePromise({
      transcript,
      latencyMs: firstWordAt ? Math.round(firstWordAt - startedAt) : null,
      durationMs: firstWordAt && lastResultAt ? Math.max(0, Math.round(lastResultAt - firstWordAt)) : 0,
      reason,
      error: error || null,
    });
  };

  const armSilence = () => {
    clearTimeout(silenceT);
    silenceT = setTimeout(() => finish("silence"), silenceMs);
  };

  const startInstance = () => {
    if (settled) return;
    const rec = new SR();
    active = rec;
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    instFinal = "";
    instInterim = "";

    rec.onresult = (ev) => {
      if (settled) return;
      let fin = "";
      let tmp = "";
      for (let i = 0; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) fin += `${r[0].transcript} `;
        else tmp += `${r[0].transcript} `;
      }
      instFinal = fin.trim();
      instInterim = tmp.trim();
      const live = current();
      lastResultAt = performance.now();
      if (!firstWordAt && live) {
        firstWordAt = lastResultAt;
        clearTimeout(noSpeechT);
        if (onFirstWord) onFirstWord(Math.round(firstWordAt - startedAt));
      }
      if (onPartial) onPartial(live);
      armSilence();
    };

    rec.onerror = (ev) => {
      const code = ev && ev.error;
      if (code && FATAL_ERRORS.includes(code)) finish("error", code);
    };

    rec.onend = () => {
      if (settled) return;
      base = mergeSpeech(base, `${instFinal} ${instInterim}`.trim());
      instFinal = "";
      instInterim = "";
      restartT = setTimeout(startInstance, 80);
    };

    try {
      rec.start();
    } catch {
      restartT = setTimeout(startInstance, 250);
    }
  };

  noSpeechT = setTimeout(() => {
    if (!firstWordAt) finish("no-speech");
  }, noSpeechMs);
  hardT = setTimeout(() => finish("max"), maxMs);
  startInstance();

  return { promise, stop: () => finish("manual") };
}

/* ------------------------------------------------------------------ */
/* Enregistrement micro sur iPhone / Safari puis transcription Gemini  */
/* ------------------------------------------------------------------ */

function toWav16k(chunks, inRate) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const merged = new Float32Array(total);
  let o = 0;
  for (const c of chunks) {
    merged.set(c, o);
    o += c.length;
  }
  const outRate = 16000;
  const ratio = inRate / outRate;
  const outLen = Math.floor(merged.length / ratio);
  const pcm = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += merged[j];
    const v = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const buffer = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buffer);
  const w = (off, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  w(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, outRate, true);
  view.setUint32(28, outRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  w(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  new Int16Array(buffer, 44).set(pcm);
  const bytes = new Uint8Array(buffer);
  let bin = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  return btoa(bin);
}

/* Enregistre un tour de parole, s'arrête sur silence et rend immédiatement le haut-parleur principal sur iOS. */
export function recordTurn({ silenceMs = 2200, noSpeechMs = 12000, maxMs = 45000, onFirstWord } = {}) {
  let settled = false;
  let resolvePromise;
  const promise = new Promise((r) => {
    resolvePromise = r;
  });
  let stream = null;
  let node = null;
  let source = null;
  let mute = null;
  let finishRef = () => {};

  const empty = (reason, error) => ({ wavBase64: "", latencyMs: null, durationMs: 0, reason, error: error || null });

  (async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.audioSession) {
        try {
          navigator.audioSession.type = "play-and-record";
        } catch {
          /* ignore */
        }
      }
      const Ctor = AC();
      if (!sharedCtx || sharedCtx.state === "closed") sharedCtx = new Ctor();
      if (sharedCtx.state === "suspended") await sharedCtx.resume();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      settled = true;
      const denied = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      resolvePromise(empty("error", denied ? "not-allowed" : "audio-capture"));
      return;
    }
    if (settled) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    const ctx = sharedCtx;
    const chunks = [];
    const startedAt = performance.now();
    let firstVoiceAt = null;
    let lastVoiceAt = null;
    let noiseSum = 0;
    let noiseN = 0;
    let threshold = 0.02;

    source = ctx.createMediaStreamSource(stream);
    node = ctx.createScriptProcessor(4096, 1, 1);
    mute = ctx.createGain();
    mute.gain.value = 0;

    const cleanup = () => {
      try {
        node.onaudioprocess = null;
        source.disconnect();
        node.disconnect();
        mute.disconnect();
      } catch {
        /* déjà déconnecté */
      }
      if (stream) stream.getTracks().forEach((t) => t.stop());
      // Indispensable sur iPhone : dès que le micro est coupé, on suspend l'AudioContext
      // et on repasse l'audioSession en 'playback' pour que le son ne sorte PAS par le petit écouteur téléphonique.
      if (isIOS()) {
        if (sharedCtx && sharedCtx.state === "running") {
          sharedCtx.suspend().catch(() => {});
        }
        if (typeof navigator !== "undefined" && navigator.audioSession) {
          try {
            navigator.audioSession.type = "playback";
          } catch {
            /* ignore */
          }
        }
      }
    };

    finishRef = (reason) => {
      if (settled) return;
      settled = true;
      clearTimeout(noSpeechT);
      clearTimeout(hardT);
      clearInterval(tick);
      cleanup();
      if (!firstVoiceAt) return resolvePromise(empty(reason));
      resolvePromise({
        wavBase64: toWav16k(chunks, ctx.sampleRate),
        latencyMs: Math.round(firstVoiceAt - startedAt),
        durationMs: Math.max(0, Math.round(lastVoiceAt - firstVoiceAt)),
        reason,
        error: null,
      });
    };

    node.onaudioprocess = (ev) => {
      if (settled) return;
      const data = ev.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(data));
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      const now = performance.now();
      if (now - startedAt < 400) {
        noiseSum += rms;
        noiseN += 1;
        threshold = Math.max(0.02, (noiseSum / noiseN) * 3);
        return;
      }
      if (rms > threshold) {
        if (!firstVoiceAt) {
          firstVoiceAt = now;
          clearTimeout(noSpeechT);
          if (onFirstWord) onFirstWord(Math.round(now - startedAt));
        }
        lastVoiceAt = now;
      }
    };

    source.connect(node);
    node.connect(mute);
    mute.connect(ctx.destination);

    const noSpeechT = setTimeout(() => {
      if (!firstVoiceAt) finishRef("no-speech");
    }, noSpeechMs);
    const hardT = setTimeout(() => finishRef("max"), maxMs);
    const tick = setInterval(() => {
      if (firstVoiceAt && performance.now() - lastVoiceAt > silenceMs) finishRef("silence");
    }, 200);
  })();

  return {
    promise,
    stop: () => {
      if (settled) return;
      finishRef("manual");
      if (!settled) {
        settled = true;
        if (stream) stream.getTracks().forEach((t) => t.stop());
        resolvePromise(empty("manual"));
      }
    },
  };
}
