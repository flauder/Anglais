import { mergeSpeech } from "./pedagogy.js";

/* ------------------------------------------------------------------ */
/* Synthèse vocale (le coach parle)                                    */
/* ------------------------------------------------------------------ */

export const getSR = () =>
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition || null : null;

export const canSpeak = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";

function waitForVoices(synth, timeoutMs = 700) {
  return new Promise((resolve) => {
    const initial = synth.getVoices() || [];
    if (initial.length > 0) return resolve(initial);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(synth.getVoices() || []);
    };
    const timer = setTimeout(finish, timeoutMs);
    try {
      synth.addEventListener(
        "voiceschanged",
        () => {
          clearTimeout(timer);
          finish();
        },
        { once: true }
      );
    } catch {
      clearTimeout(timer);
      finish();
    }
  });
}

export function listEnglishVoices() {
  if (!canSpeak()) return [];
  return (window.speechSynthesis.getVoices() || []).filter((v) => /^en/i.test(v.lang));
}

export function cancelSpeech() {
  try {
    if (canSpeak()) window.speechSynthesis.cancel();
  } catch {
    /* rien à annuler */
  }
}

/* Résout toujours (fin normale, erreur ou délai de sécurité) pour ne jamais bloquer une session. */
/* ------------------------------------------------------------------ */
/* Session audio iPhone : quand le micro s'ouvre, iOS bascule le son    */
/* sur l'écouteur du haut (volume très faible). On déclare l'usage     */
/* avant d'enregistrer, puis on remet la lecture sur le haut-parleur.   */
/* Sans effet sur Android et les navigateurs sans navigator.audioSession. */
/* ------------------------------------------------------------------ */

export const hasAudioSession = () => typeof navigator !== "undefined" && Boolean(navigator.audioSession);

export function audioForRecording() {
  try {
    if (hasAudioSession()) navigator.audioSession.type = "play-and-record";
  } catch {
    /* non pris en charge */
  }
}

export function audioForPlayback() {
  try {
    if (!hasAudioSession()) return;
    // « playback » puis « auto » : force iOS à refaire le routage vers le haut-parleur.
    navigator.audioSession.type = "playback";
    navigator.audioSession.type = "auto";
    navigator.audioSession.type = "playback";
  } catch {
    /* non pris en charge */
  }
}

export function speak(text, { voiceURI = "", rate = 0.95, lang = "en" } = {}) {
  return new Promise((resolve) => {
    if (!canSpeak() || !text) return resolve(false);
    const synth = window.speechSynthesis;
    let finished = false;
    const done = (ok) => {
      if (finished) return;
      finished = true;
      clearTimeout(safety);
      resolve(ok);
    };
    const safety = setTimeout(() => done(false), Math.max(5000, String(text).length * 110 + 4000));
    (async () => {
      try {
        synth.cancel();
        audioForPlayback();
        const voices = await waitForVoices(synth);
        const utterance = new window.SpeechSynthesisUtterance(text);
        const fr = lang === "fr";
        const v = fr
          ? voices.find((x) => /fr-FR/i.test(x.lang)) || voices.find((x) => /^fr/i.test(x.lang))
          : voices.find((x) => voiceURI && x.voiceURI === voiceURI) ||
            voices.find((x) => /en-GB/i.test(x.lang)) ||
            voices.find((x) => /^en/i.test(x.lang));
        if (v) {
          utterance.voice = v;
          utterance.lang = v.lang;
        } else {
          utterance.lang = fr ? "fr-FR" : "en-US";
        }
        utterance.rate = rate;
        utterance.onend = () => done(true);
        utterance.onerror = () => done(false);
        synth.speak(utterance);
      } catch {
        done(false);
      }
    })();
  });
}

/* ------------------------------------------------------------------ */
/* Reconnaissance vocale (l'utilisateur parle)                         */
/*                                                                     */
/* Choix délibéré : continuous = false avec relance entre les phrases. */
/* Le mode continu de Chrome sur Android duplique des mots dans la     */
/* transcription. Ici chaque instance est repliée dans la base via     */
/* mergeSpeech, qui écarte les doublons.                               */
/* ------------------------------------------------------------------ */

const FATAL_ERRORS = ["not-allowed", "service-not-allowed", "audio-capture", "network", "language-not-supported"];

export function speechErrorMessage(code) {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Le micro est bloqué. Autorise-le dans les réglages du site (cadenas de la barre d'adresse), ou passe en mode écrit.";
    case "audio-capture":
      return "Aucun micro détecté. Vérifie qu'aucune autre application ne l'utilise, ou passe en mode écrit.";
    case "network":
      return "La reconnaissance vocale de Chrome a besoin d'une connexion internet. Vérifie ton réseau, ou passe en mode écrit.";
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
/* Solution de secours (iPhone, Safari) : enregistrement du micro puis  */
/* transcription par Gemini. La reconnaissance vocale native n'existe   */
/* pas sur iOS depuis l'icône d'écran d'accueil et reste instable dans  */
/* Safari ; le micro, lui, fonctionne partout.                          */
/* ------------------------------------------------------------------ */

const AC = () => (typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext || null : null);

export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const canRecord = () =>
  typeof navigator !== "undefined" && Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && AC());

/* À privilégier quand la reconnaissance native est absente ou peu fiable. */
export const needsRecorder = () => canRecord() && (isIOS() || !getSR());

let sharedCtx = null;

/* À appeler dans un geste de l'utilisateur (clic) : iOS refuse de démarrer l'audio sinon. */
export function unlockAudio() {
  try {
    const Ctor = AC();
    if (!Ctor) return;
    if (!sharedCtx || sharedCtx.state === "closed") sharedCtx = new Ctor();
    if (sharedCtx.state === "suspended") sharedCtx.resume();
    const buf = sharedCtx.createBuffer(1, 1, 22050);
    const src = sharedCtx.createBufferSource();
    src.buffer = buf;
    src.connect(sharedCtx.destination);
    src.start(0);
  } catch {
    /* sans effet */
  }
}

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

/* Enregistre un tour de parole, s'arrête sur silence. Résout { wavBase64, latencyMs, durationMs, reason, error }. */
export function recordTurn({ silenceMs = 2200, noSpeechMs = 12000, maxMs = 45000, onFirstWord, onLevel } = {}) {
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
      const Ctor = AC();
      if (!sharedCtx || sharedCtx.state === "closed") sharedCtx = new Ctor();
      if (sharedCtx.state === "suspended") await sharedCtx.resume();
      audioForRecording();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      audioForPlayback();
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
      audioForPlayback();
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
      if (onLevel) onLevel(rms);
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
        audioForPlayback();
        resolvePromise(empty("manual"));
      }
    },
  };
}
