/* Une prise de parole ponctuelle (répéter une phrase, répondre à une question),
   avec la reconnaissance native quand elle existe, sinon enregistrement et transcription Gemini (iPhone). */
import { getSR, listen, needsRecorder, recordTurn, unlockAudio } from "./speech.js";
import { transcribeWav } from "./gemini.js";

export const canCapture = () => Boolean(getSR()) || needsRecorder();

export function captureOnce({ settings, onPartial, silenceMs = 1800, maxMs = 30000 }) {
  if (needsRecorder()) {
    unlockAudio();
    const rec = recordTurn({ silenceMs, noSpeechMs: 10000, maxMs });
    const promise = rec.promise.then(async (got) => {
      if (got.error) return { transcript: "", error: got.error };
      if (!got.wavBase64) return { transcript: "", error: null };
      if (onPartial) onPartial("Transcription...");
      try {
        const text = await transcribeWav({ apiKey: settings.apiKey, model: settings.model, wavBase64: got.wavBase64 });
        return { transcript: text, latencyMs: got.latencyMs, durationMs: got.durationMs, error: null };
      } catch (e) {
        return { transcript: "", error: "transcription", message: e.message };
      }
    });
    return { promise, stop: rec.stop };
  }
  const l = listen({ lang: settings.recognitionLang, silenceMs, noSpeechMs: 10000, maxMs, onPartial });
  return { promise: l.promise, stop: l.stop };
}
