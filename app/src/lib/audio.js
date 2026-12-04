/* Synthèse vocale, reconnaissance vocale, capture WAV (iOS + prononciation) et réécoute A/B. */

import { mergeTranscripts } from "./srs";

export const getSpeechRecognitionCtor = () =>
  (typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null;

export const hasSpeechSynthesis = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";

const getAudioContextCtor = () =>
  (typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext)) || null;

export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const hasMicCapture = () =>
  typeof navigator !== "undefined" && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && getAudioContextCtor());

export const shouldUseWavFallback = () => hasMicCapture() && (isIOS() || !getSpeechRecognitionCtor());

/* Référence globale pour éviter le garbage-collection prématuré d'utterance sous Chrome/Safari */
let activeUtterance = null;
let speechUnlocked = false;

export function unlockSpeechSynthesis() {
  if (!hasSpeechSynthesis()) return;
  try {
    const synth = window.speechSynthesis;
    if (synth.paused) synth.resume();
    if (!speechUnlocked) {
      const prime = new window.SpeechSynthesisUtterance(" ");
      prime.volume = 0;
      prime.rate = 10;
      prime.lang = "en-US";
      activeUtterance = prime;
      synth.speak(prime);
      speechUnlocked = true;
    }
  } catch {}
}

function waitVoices(synth, timeout = 800) {
  const existing = synth.getVoices() || [];
  if (existing.length > 0) return Promise.resolve(existing);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(synth.getVoices() || []);
    };
    const timer = setTimeout(finish, timeout);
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
  return hasSpeechSynthesis()
    ? (window.speechSynthesis.getVoices() || []).filter((v) => /^en/i.test(v.lang))
    : [];
}

export function stopSpeaking() {
  try {
    activeUtterance = null;
    if (hasSpeechSynthesis()) window.speechSynthesis.cancel();
  } catch {}
}

function pickVoice(voices, { voiceURI = "", lang = "en" }) {
  const isFr = lang === "fr";
  if (isFr) {
    return voices.find((v) => /fr-FR/i.test(v.lang)) || voices.find((v) => /^fr/i.test(v.lang)) || null;
  }
  return (
    (voiceURI ? voices.find((v) => v.voiceURI === voiceURI) : null) ||
    voices.find((v) => /en-GB/i.test(v.lang) && v.localService) ||
    voices.find((v) => /en-US/i.test(v.lang) && v.localService) ||
    voices.find((v) => /en-GB/i.test(v.lang)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

export function speakText(text, { voiceURI = "", rate = 0.95, lang = "en" } = {}) {
  return new Promise((resolve) => {
    if (!hasSpeechSynthesis() || !text) return resolve(false);
    const synth = window.speechSynthesis;
    let done = false;

    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      clearInterval(resumeHeartbeat);
      resolve(ok);
    };

    const guard = setTimeout(() => finish(false), Math.max(6000, String(text).length * 130 + 5000));
    /* Contournement du bug Chrome qui met parfois speechSynthesis en pause après ~15s */
    const resumeHeartbeat = setInterval(() => {
      try {
        if (synth.speaking && synth.paused) synth.resume();
      } catch {}
    }, 3000);

    const launch = (voices, allowRetry) => {
      try {
        if (synth.paused) synth.resume();
        const utt = new window.SpeechSynthesisUtterance(String(text));
        const isFr = lang === "fr";
        const voice = allowRetry ? pickVoice(voices, { voiceURI, lang }) : null;
        if (voice) {
          utt.voice = voice;
          utt.lang = voice.lang;
        } else {
          utt.lang = isFr ? "fr-FR" : "en-US";
        }
        utt.rate = Math.max(0.5, Math.min(2, Number(rate) || 0.95));
        utt.volume = 1;
        utt.onend = () => {
          if (activeUtterance === utt) activeUtterance = null;
          finish(true);
        };
        utt.onerror = () => {
          if (allowRetry && voice) {
            /* Si la voix sélectionnée échoue, on retente avec la voix système par défaut */
            launch([], false);
          } else {
            if (activeUtterance === utt) activeUtterance = null;
            finish(false);
          }
        };
        activeUtterance = utt;
        synth.speak(utt);
      } catch {
        finish(false);
      }
    };

    const startWithVoices = (voices) => {
      /* Évite le bug Chrome/Safari où cancel() + speak() dans le même tick avale le nouveau speak() */
      if (synth.speaking || synth.pending) {
        try {
          synth.cancel();
        } catch {}
        setTimeout(() => launch(voices, true), 60);
      } else {
        launch(voices, true);
      }
    };

    const immediateVoices = synth.getVoices() || [];
    if (immediateVoices.length > 0) {
      /* Synchrone pour préserver le geste utilisateur (clic) sur Safari/iOS */
      startWithVoices(immediateVoices);
    } else {
      waitVoices(synth).then((v) => startWithVoices(v));
    }
  });
}

const FATAL_SPEECH_ERRORS = ["not-allowed", "service-not-allowed", "audio-capture", "network", "language-not-supported"];

export function speechErrorMessage(code) {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Le micro est bloqué. Autorise-le dans les réglages du site (cadenas de la barre d'adresse), ou passe en mode écrit.";
    case "audio-capture":
      return "Aucun micro détecté. Vérifie qu'aucune autre application ne l'utilise, ou passe en mode écrit.";
    case "network":
      return "La reconnaissance vocale du navigateur a besoin d'une connexion internet. Vérifie ton réseau, ou passe en mode écrit.";
    case "language-not-supported":
      return "Cette langue n'est pas disponible pour la reconnaissance vocale sur cet appareil.";
    default:
      return "La reconnaissance vocale a échoué. Tu peux passer en mode écrit.";
  }
}

export function startSpeechRecognition({
  lang = "en-US",
  silenceMs = 2200,
  noSpeechMs = 12000,
  maxMs = 45000,
  pushToTalk = false,
  onPartial,
  onFirstWord
} = {}) {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return {
      promise: Promise.resolve({ transcript: "", latencyMs: null, durationMs: 0, reason: "unsupported", error: "unsupported" }),
      stop: () => {}
    };
  }

  let committed = "";
  let finals = "";
  let interim = "";
  let firstWordAt = null;
  let lastWordAt = null;
  let finished = false;
  let rec = null;
  let silenceTimer = null;
  let noSpeechTimer = null;
  let maxTimer = null;
  let restartTimer = null;
  const startedAt = performance.now();

  let resolvePromise;
  const promise = new Promise((r) => {
    resolvePromise = r;
  });

  const currentText = () => mergeTranscripts(committed, `${finals} ${interim}`.trim());

  const clearTimers = () => {
    clearTimeout(silenceTimer);
    clearTimeout(noSpeechTimer);
    clearTimeout(maxTimer);
    clearTimeout(restartTimer);
  };

  const finish = (reason, error) => {
    if (finished) return;
    finished = true;
    clearTimers();
    const transcript = currentText();
    try {
      rec && rec.abort();
    } catch {}
    resolvePromise({
      transcript,
      latencyMs: firstWordAt ? Math.round(firstWordAt - startedAt) : null,
      durationMs: firstWordAt && lastWordAt ? Math.max(0, Math.round(lastWordAt - firstWordAt)) : 0,
      reason,
      error: error || null
    });
  };

  const bumpSilence = () => {
    if (pushToTalk) return;
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => finish("silence"), silenceMs);
  };

  const launch = () => {
    if (finished) return;
    const inst = new Ctor();
    rec = inst;
    inst.lang = lang;
    inst.continuous = false;
    inst.interimResults = true;
    inst.maxAlternatives = 1;
    finals = "";
    interim = "";

    inst.onresult = (ev) => {
      if (finished) return;
      let f = "";
      let it = "";
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) f += `${res[0].transcript} `;
        else it += `${res[0].transcript} `;
      }
      finals = f.trim();
      interim = it.trim();
      const text = currentText();
      lastWordAt = performance.now();
      if (!firstWordAt && text) {
        firstWordAt = lastWordAt;
        clearTimeout(noSpeechTimer);
        onFirstWord && onFirstWord(Math.round(firstWordAt - startedAt));
      }
      onPartial && onPartial(text);
      bumpSilence();
    };

    inst.onerror = (ev) => {
      const code = ev && ev.error;
      if (code && FATAL_SPEECH_ERRORS.includes(code)) finish("error", code);
    };

    inst.onend = () => {
      if (finished) return;
      committed = mergeTranscripts(committed, `${finals} ${interim}`.trim());
      finals = "";
      interim = "";
      restartTimer = setTimeout(launch, 80);
    };

    try {
      inst.start();
    } catch {
      restartTimer = setTimeout(launch, 250);
    }
  };

  if (!pushToTalk) {
    noSpeechTimer = setTimeout(() => {
      if (!firstWordAt) finish("no-speech");
    }, noSpeechMs);
  }
  maxTimer = setTimeout(() => finish("max"), maxMs);
  launch();

  return { promise, stop: () => finish("manual") };
}

let sharedAudioCtx = null;

export function unlockAudio() {
  unlockSpeechSynthesis();
  try {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") sharedAudioCtx = new Ctor();
    if (sharedAudioCtx.state === "suspended") sharedAudioCtx.resume();
    const buf = sharedAudioCtx.createBuffer(1, 1, 22050);
    const src = sharedAudioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(sharedAudioCtx.destination);
    src.start(0);
  } catch {}
}

export function encodeWavBase64(chunks, sampleRate) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const merged = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const targetRate = 16000;
  const ratio = sampleRate / targetRate;
  const outLen = Math.floor(merged.length / ratio);
  const pcm = new Int16Array(outLen);

  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += merged[j];
    const sample = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
    pcm[i] = sample < 0 ? sample * 32768 : sample * 32767;
  }

  const buffer = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buffer);
  const writeStr = (pos, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  new Int16Array(buffer, 44).set(pcm);

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const step = 32768;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export function startWavRecorder({
  silenceMs = 2200,
  noSpeechMs = 12000,
  maxMs = 45000,
  pushToTalk = false,
  onFirstWord
} = {}) {
  let done = false;
  let resolvePromise;
  const promise = new Promise((r) => {
    resolvePromise = r;
  });

  let stream = null;
  let processor = null;
  let source = null;
  let gain = null;
  let finishFn = () => {};

  const emptyResult = (reason, error) => ({
    wavBase64: "",
    latencyMs: null,
    durationMs: 0,
    reason,
    error: error || null
  });

  (async () => {
    try {
      const Ctor = getAudioContextCtor();
      if (!sharedAudioCtx || sharedAudioCtx.state === "closed") sharedAudioCtx = new Ctor();
      if (sharedAudioCtx.state === "suspended") await sharedAudioCtx.resume();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
    } catch (err) {
      done = true;
      const denied = err && (err.name === "NotAllowedError" || err.name === "SecurityError");
      resolvePromise(emptyResult("error", denied ? "not-allowed" : "audio-capture"));
      return;
    }

    if (done) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    const ctx = sharedAudioCtx;
    const chunks = [];
    const startedAt = performance.now();
    let firstVoiceAt = null;
    let lastVoiceAt = null;
    let noiseSum = 0;
    let noiseCount = 0;
    let threshold = 0.018;

    source = ctx.createMediaStreamSource(stream);
    processor = ctx.createScriptProcessor(4096, 1, 1);
    gain = ctx.createGain();
    gain.gain.value = 0;

    const cleanup = () => {
      try {
        processor.onaudioprocess = null;
        source.disconnect();
        processor.disconnect();
        gain.disconnect();
      } catch {}
      stream && stream.getTracks().forEach((t) => t.stop());
      /* Libère la session audio micro pour que le haut-parleur retrouve tout son volume sur mobile/iOS */
      try {
        if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
      } catch {}
    };

    let noSpeechTimer = null;
    let maxTimer = null;
    let silenceInterval = null;

    finishFn = (reason) => {
      if (done) return;
      done = true;
      clearTimeout(noSpeechTimer);
      clearTimeout(maxTimer);
      clearInterval(silenceInterval);
      cleanup();

      const hasAudio = pushToTalk ? chunks.length > 0 : !!firstVoiceAt;
      if (!hasAudio) return resolvePromise(emptyResult(reason));

      const now = performance.now();
      const startRef = firstVoiceAt || startedAt;
      const endRef = lastVoiceAt || now;
      resolvePromise({
        wavBase64: encodeWavBase64(chunks, ctx.sampleRate),
        latencyMs: firstVoiceAt ? Math.round(firstVoiceAt - startedAt) : null,
        durationMs: Math.max(0, Math.round(endRef - startRef)),
        reason,
        error: null
      });
    };

    processor.onaudioprocess = (ev) => {
      if (done) return;
      const buf = ev.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(buf));
      let sq = 0;
      for (let i = 0; i < buf.length; i++) sq += buf[i] * buf[i];
      const rms = Math.sqrt(sq / buf.length);
      const now = performance.now();

      if (now - startedAt < 250 && rms < 0.06) {
        noiseSum += rms;
        noiseCount += 1;
        threshold = Math.min(0.045, Math.max(0.015, (noiseSum / noiseCount) * 2.2));
        return;
      }

      if (rms > threshold) {
        if (!firstVoiceAt) {
          firstVoiceAt = now;
          clearTimeout(noSpeechTimer);
          onFirstWord && onFirstWord(Math.round(now - startedAt));
        }
        lastVoiceAt = now;
      }
    };

    source.connect(processor);
    processor.connect(gain);
    gain.connect(ctx.destination);

    if (!pushToTalk) {
      noSpeechTimer = setTimeout(() => {
        if (!firstVoiceAt) finishFn("no-speech");
      }, noSpeechMs);
      silenceInterval = setInterval(() => {
        if (firstVoiceAt && performance.now() - lastVoiceAt > silenceMs) {
          finishFn("silence");
        }
      }, 200);
    }
    maxTimer = setTimeout(() => finishFn("max"), maxMs);
  })();

  return {
    promise,
    stop: () => {
      if (done) return;
      finishFn("manual");
      if (!done) {
        done = true;
        stream && stream.getTracks().forEach((t) => t.stop());
        resolvePromise(emptyResult("manual"));
      }
    }
  };
}

let activeAudioEl = null;
let activeBlobUrl = null;

export function playWavBase64(wavBase64) {
  return new Promise((resolve) => {
    if (!wavBase64) return resolve(false);
    try {
      stopAudioPlayback();
      const binary = atob(wavBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: "audio/wav" });
      const url = URL.createObjectURL(blob);
      activeBlobUrl = url;
      const audio = new Audio(url);
      audio.volume = 1;
      activeAudioEl = audio;
      const done = (ok) => {
        if (activeAudioEl === audio) activeAudioEl = null;
        if (activeBlobUrl === url) {
          URL.revokeObjectURL(url);
          activeBlobUrl = null;
        }
        resolve(ok);
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      audio.play().catch(() => done(false));
    } catch {
      resolve(false);
    }
  });
}

export function stopAudioPlayback() {
  try {
    if (activeAudioEl) {
      activeAudioEl.pause();
      activeAudioEl = null;
    }
    if (activeBlobUrl) {
      URL.revokeObjectURL(activeBlobUrl);
      activeBlobUrl = null;
    }
  } catch {}
}
