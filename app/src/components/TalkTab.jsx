/* Onglet Parler : Accueil, Conversation, Histoire à traduire, Pitch 60s, Test de placement, Débrief & Rejoue à chaud. */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { PITCH_PROMPTS } from "../data/content";
import {
  CATEGORIES,
  CEFR_LEVELS,
  PERSONAS,
  PLACEMENT_TASKS,
  THEMES
} from "../data/curriculum";
import {
  getSpeechRecognitionCtor,
  hasMicCapture,
  hasSpeechSynthesis,
  playWavBase64,
  shouldUseWavFallback,
  speakText,
  speechErrorMessage,
  startSpeechRecognition,
  startWavRecorder,
  stopAudioPlayback,
  stopSpeaking,
  unlockAudio
} from "../lib/audio";
import { formatSpoken, greetingForNow, touchActivity } from "../lib/dates";
import {
  ANALYSIS_SCHEMA,
  buildAnalysisSystemPrompt,
  buildCoachSystemPrompt,
  callGemini,
  formatTranscriptForAnalysis,
  generateStory,
  transcribeAudio
} from "../lib/gemini";
import {
  buildSkillProfile,
  computeCurriculum,
  mergeErrors,
  mergeVocab,
  parseCefr,
  pickNextModule,
  pickWordOfDay,
  recordSkillSnapshot,
  updateLevel
} from "../lib/srs";
import { DrillCard } from "./DrillCard";
import { Icon, Orb, Seal, Waves } from "./Icons";

const OPENING_PROMPT =
  "Start the conversation naturally with a brief opening and one question aligned with the session objective.";

export function TalkTab({
  state,
  persist,
  today,
  goTab,
  setLive,
  dueCount,
  recs,
  todayMin,
  view,
  setView,
  onAfterSession
}) {
  const canWav = hasMicCapture();
  const useWavMode = canWav && (shouldUseWavFallback() || !!state.settings.audioPronunciation);
  const canVoice = !!getSpeechRecognitionCtor() || canWav;
  const canTTS = hasSpeechSynthesis();

  const [selectedModId, setSelectedModId] = useState("auto");
  const [theme, setTheme] = useState(THEMES[0]);
  const [inputMode, setInputMode] = useState(canVoice ? "voice" : "text");
  const [phase, setPhase] = useState("idle"); /* idle | thinking | speaking | listening | transcribing | reveal | analyzing */
  const [sessionKind, setSessionKind] = useState("session"); /* session | story | pitch | test */
  const [coachText, setCoachText] = useState("");
  const [coachLang, setCoachLang] = useState("en");
  const [textRevealed, setTextRevealed] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [lastLatency, setLastLatency] = useState(null);
  const [debrief, setDebrief] = useState(null);
  const [errMsg, setErrMsg] = useState("");
  const [typedText, setTypedText] = useState("");
  const [progress, setProgress] = useState({ n: 0, max: 0 });
  const [revealData, setRevealData] = useState(null);
  const [showOptions, setShowOptions] = useState(false);
  const [pitchPrompt, setPitchPrompt] = useState(() => PITCH_PROMPTS[0]);
  const [pitchSecondsLeft, setPitchSecondsLeft] = useState(60);

  /* Mini-round "Rejoue tes erreurs à chaud" */
  const [hotQueue, setHotQueue] = useState([]);
  const [hotIdx, setHotIdx] = useState(0);
  const [hotDone, setHotDone] = useState(false);

  const nextRevealRef = useRef(null);
  const runningRef = useRef(false);
  const recRef = useRef(null);
  const abortRef = useRef(null);
  const textResolveRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const inputModeRef = useRef(inputMode);
  inputModeRef.current = inputMode;
  const pitchTimerRef = useRef(null);

  const curriculum = useMemo(
    () => computeCurriculum(state.sessions, state.errors),
    [state.sessions, state.errors]
  );

  const activeModule = useMemo(() => {
    if (selectedModId === "auto") {
      return pickNextModule(state.errors, state.sessions, state.profile.level);
    }
    return curriculum.find((m) => m.id === selectedModId) || curriculum[0];
  }, [selectedModId, state.errors, state.sessions, state.profile.level, curriculum]);

  const wordOfDay = useMemo(() => pickWordOfDay(today), [today]);
  const isLive = phase !== "idle";
  const hasBaseline = !!state.profile.baseline;

  useEffect(() => {
    return () => {
      runningRef.current = false;
      clearInterval(pitchTimerRef.current);
      abortRef.current && abortRef.current.abort();
      recRef.current && recRef.current.stop();
      textResolveRef.current && textResolveRef.current({ transcript: "" });
      nextRevealRef.current && nextRevealRef.current();
      stopSpeaking();
      stopAudioPlayback();
    };
  }, []);

  function waitForTypedAnswer() {
    return new Promise((resolve) => {
      textResolveRef.current = (val) => {
        textResolveRef.current = null;
        resolve(val);
      };
    });
  }

  function submitTyped() {
    const clean = typedText.trim();
    if (!clean || !textResolveRef.current) return;
    setTypedText("");
    textResolveRef.current({ transcript: clean, latencyMs: null, durationMs: 0, wavBase64: "" });
  }

  async function speakAndListen(promptText, opts = {}) {
    const st = stateRef.current;
    const lang = opts.speakLang || "en";
    setCoachText(promptText);
    setCoachLang(lang);
    setTextRevealed(false);

    if (canTTS && !opts.skipTTS) {
      setPhase("speaking");
      setLiveTranscript("");
      await speakText(promptText, {
        voiceURI: st.settings.voiceURI,
        rate: st.settings.speechRate,
        lang
      });
      if (!runningRef.current) return null;
    }

    setPhase("listening");
    setLastLatency(null);

    const ptt = !!st.settings.pushToTalk;
    const shouldUseWav =
      inputModeRef.current === "voice" &&
      canWav &&
      (shouldUseWavFallback() || !!st.settings.audioPronunciation || !!opts.forceWav);

    if (shouldUseWav) {
      const rec = startWavRecorder({
        silenceMs: opts.silenceMs || st.settings.silenceMs,
        noSpeechMs: opts.noSpeechMs || 12000,
        maxMs: opts.maxMs || 45000,
        pushToTalk: ptt,
        onFirstWord: (ms) => setLastLatency(ms)
      });
      recRef.current = rec;
      setLiveTranscript(ptt ? "Parle librement, puis appuie sur « J'ai fini »..." : "Je t'écoute...");
      const res = await rec.promise;
      recRef.current = null;
      if (res.error) {
        setErrMsg(speechErrorMessage(res.error));
        setInputMode("text");
        inputModeRef.current = "text";
        runningRef.current = false;
        return null;
      }
      if (!res.wavBase64) {
        setLiveTranscript("");
        return null;
      }

      setPhase("transcribing");
      setLiveTranscript("Transcription en cours...");
      const ac = new AbortController();
      abortRef.current = ac;
      try {
        const transcript = await transcribeAudio({
          apiKey: st.settings.apiKey,
          model: st.settings.model,
          wavBase64: res.wavBase64,
          signal: ac.signal
        });
        setLiveTranscript(transcript);
        return transcript
          ? {
              transcript,
              latencyMs: res.latencyMs,
              durationMs: res.durationMs,
              wavBase64: res.wavBase64
            }
          : null;
      } catch (e) {
        if (runningRef.current) setErrMsg(e.message || "Transcription impossible.");
        return null;
      } finally {
        if (abortRef.current === ac) abortRef.current = null;
      }
    }

    if (inputModeRef.current === "voice" && getSpeechRecognitionCtor()) {
      const rec = startSpeechRecognition({
        lang: st.settings.recognitionLang,
        silenceMs: opts.silenceMs || st.settings.silenceMs,
        noSpeechMs: opts.noSpeechMs || 12000,
        maxMs: opts.maxMs || 45000,
        pushToTalk: ptt,
        onPartial: setLiveTranscript,
        onFirstWord: (ms) => setLastLatency(ms)
      });
      recRef.current = rec;
      const res = await rec.promise;
      recRef.current = null;
      if (res.error) {
        setErrMsg(speechErrorMessage(res.error));
        setInputMode("text");
        inputModeRef.current = "text";
        runningRef.current = false;
      }
      return res.transcript ? { ...res, wavBase64: "" } : null;
    }

    setLiveTranscript("");
    const typed = await waitForTypedAnswer();
    return typed && typed.transcript ? typed : null;
  }

  function requireApiKey() {
    const st = stateRef.current;
    if (!st.settings.apiKey || !st.settings.apiKey.trim()) {
      setErrMsg("Renseigne ta clé API Gemini dans Réglages avant de démarrer.");
      goTab("settings");
      return false;
    }
    return true;
  }

  function computeMetrics(utterances) {
    const spokenMs = utterances.reduce((a, u) => a + (u.durationMs || 0), 0);
    const wordCount = utterances.reduce(
      (a, u) => a + u.transcript.trim().split(/\s+/).filter(Boolean).length,
      0
    );
    const lats = utterances.map((u) => u.latencyMs).filter((v) => typeof v === "number");
    const avgLatencyMs = lats.length ? Math.round(lats.reduce((a, b) => a + b, 0) / lats.length) : null;
    return { spokenMs, wordCount, avgLatencyMs };
  }

  function pickBestAudioSample(utterances) {
    /* On choisit la prise la plus riche en mots (< 1.4 Mo base64) pour l'analyse de prononciation */
    const withAudio = utterances.filter((u) => u.wavBase64 && u.wavBase64.length > 4000 && u.wavBase64.length < 1800000);
    if (!withAudio.length) return "";
    withAudio.sort((a, b) => b.transcript.length - a.transcript.length);
    return withAudio[0].wavBase64;
  }

  async function runAnalysis({
    pairs,
    module,
    targets,
    vocab,
    modeTag,
    translation = false,
    pitch = false,
    lastWav = ""
  }) {
    const st = stateRef.current;
    const utterances = pairs.map((p) => p.utterance);
    if (!utterances.length) {
      setPhase("idle");
      setLive(false);
      return;
    }

    setPhase("analyzing");
    const sessionId = String(Date.now());
    const { spokenMs, wordCount, avgLatencyMs } = computeMetrics(utterances);
    const audioSample = st.settings.audioPronunciation ? pickBestAudioSample(utterances) : "";

    try {
      const parts = [{ text: formatTranscriptForAnalysis(pairs) }];
      if (audioSample) {
        parts.unshift({ inlineData: { mimeType: "audio/wav", data: audioSample } });
      }

      const analysis = await callGemini({
        apiKey: st.settings.apiKey,
        model: st.settings.model,
        system: buildAnalysisSystemPrompt({
          module,
          level: st.profile.level,
          targets,
          vocab,
          translation,
          pitch,
          hasAudioSample: !!audioSample
        }),
        jsonSchema: ANALYSIS_SCHEMA,
        contents: [{ role: "user", parts }]
      });

      const skills = wordCount >= 40 ? buildSkillProfile(analysis.skills, avgLatencyMs) : null;

      persist((prev) => {
        const nextErrors = mergeErrors(
          prev.errors,
          analysis.errors || [],
          analysis.verifiedTargetIds || [],
          utterances,
          today
        );
        const nextVocab = mergeVocab(
          prev.profile.vocabCards || [],
          analysis.newWords || [],
          analysis.verifiedVocabIds || [],
          utterances,
          today
        );
        const nextSessions = [
          ...prev.sessions,
          {
            id: sessionId,
            date: new Date().toISOString(),
            mode: modeTag,
            objectiveId: module.id,
            objectiveAchieved: !!analysis.objectiveAchieved,
            spokenMs,
            wordCount,
            avgLatencyMs,
            errorCount: (analysis.errors || []).length,
            pillars: analysis.pillars || null,
            analysisFailed: false
          }
        ].slice(-150);

        let nextProfile = updateLevel(
          prev.profile,
          analysis.level,
          sessionId,
          wordCount,
          nextErrors,
          nextSessions,
          analysis.pillars,
          today
        );
        const parsedLvl = parseCefr(analysis.level);
        if (skills && parsedLvl) {
          nextProfile = recordSkillSnapshot(nextProfile, {
            date: today,
            kind: "session",
            level: parsedLvl,
            skills
          });
        }

        return {
          ...prev,
          profile: touchActivity(
            {
              ...nextProfile,
              totalSpokenMs: (prev.profile.totalSpokenMs || 0) + spokenMs,
              strengths: [...new Set([...(prev.profile.strengths || []), ...(analysis.strengths || [])])].slice(-12),
              vocabCards: nextVocab
            },
            today
          ),
          sessions: nextSessions,
          errors: nextErrors
        };
      });

      setHotQueue([]);
      setHotIdx(0);
      setHotDone(false);
      setDebrief({
        kind: modeTag === "pitch" ? "pitch" : modeTag === "story" ? "story" : "session",
        analysis,
        spokenMs,
        wordCount,
        avgLatencyMs,
        wavBase64: lastWav || audioSample
      });
      onAfterSession && onAfterSession();
    } catch (e) {
      persist((prev) => ({
        ...prev,
        profile: touchActivity(
          { ...prev.profile, totalSpokenMs: (prev.profile.totalSpokenMs || 0) + spokenMs },
          today
        ),
        sessions: [
          ...prev.sessions,
          {
            id: sessionId,
            date: new Date().toISOString(),
            mode: modeTag,
            objectiveId: module.id,
            objectiveAchieved: false,
            spokenMs,
            wordCount,
            avgLatencyMs,
            errorCount: 0,
            pillars: null,
            analysisFailed: true
          }
        ].slice(-150)
      }));
      setErrMsg(`Séance enregistrée, mais l'analyse a échoué : ${e.message || e}`);
    }

    setPhase("idle");
    setLive(false);
  }

  /* 1. Conversation libre / guidée */
  async function startConversation() {
    if (useWavMode) unlockAudio();
    setErrMsg("");
    setDebrief(null);
    setView("home");
    if (!requireApiKey()) return;

    const st = stateRef.current;
    const maxTurns = Math.max(3, Number(st.settings.sessionTurns) || 10);
    const persona = PERSONAS.find((p) => p.id === st.settings.personaId) || PERSONAS[0];
    const mod = activeModule;
    const targets = st.errors
      .filter((e) => e.status === "to_verify_live")
      .slice(0, 6)
      .map((e) => ({ id: e.id, ruleKey: e.ruleKey || e.category, correctText: e.correctText, faultyText: e.faultyText }));
    const vocab = (st.profile.vocabCards || [])
      .filter((v) => v.status === "to_verify_live")
      .slice(0, 6)
      .map((v) => ({ id: v.id, word: v.word, meaningFr: v.meaningFr }));

    const systemPrompt = buildCoachSystemPrompt({
      persona,
      correctionMode: st.settings.correctionMode,
      theme,
      module: mod,
      level: st.profile.level,
      targets,
      vocab
    });

    runningRef.current = true;
    setSessionKind("session");
    setLive(true);
    setPhase("thinking");
    setCoachText("");
    setLiveTranscript("");

    const history = [{ role: "user", text: OPENING_PROMPT }];
    /* Fix V14 : on stocke directement les paires alignées { prompt, utterance } */
    const pairs = [];
    let emptyStreak = 0;

    try {
      for (let i = 0; i < maxTurns && runningRef.current; i++) {
        setProgress({ n: i + 1, max: maxTurns });
        setPhase("thinking");
        const ac = new AbortController();
        abortRef.current = ac;
        let reply;
        try {
          reply = await callGemini({
            apiKey: st.settings.apiKey,
            model: st.settings.model,
            system: systemPrompt,
            contents: history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
            temperature: 0.78,
            signal: ac.signal
          });
        } finally {
          if (abortRef.current === ac) abortRef.current = null;
        }
        if (!runningRef.current) break;
        history.push({ role: "model", text: reply });

        const utt = await speakAndListen(reply);
        if (utt) {
          pairs.push({ prompt: reply, utterance: utt });
          history.push({ role: "user", text: utt.transcript });
          emptyStreak = 0;
        } else if (runningRef.current) {
          history.push({ role: "user", text: "(no answer)" });
          emptyStreak += 1;
          if (emptyStreak >= 2) {
            setErrMsg("Aucune réponse deux fois de suite : la session s'arrête ici.");
            break;
          }
        }
      }
    } catch (e) {
      if (runningRef.current) setErrMsg(e.message || "Session interrompue.");
    }

    runningRef.current = false;
    stopSpeaking();
    await runAnalysis({ pairs, module: mod, targets, vocab, modeTag: theme.id });
  }

  function waitNextReveal() {
    return new Promise((resolve) => {
      nextRevealRef.current = () => {
        nextRevealRef.current = null;
        resolve();
      };
    });
  }

  /* 2. Histoire à traduire */
  async function startStory() {
    if (useWavMode) unlockAudio();
    setErrMsg("");
    setDebrief(null);
    setView("home");
    if (!requireApiKey()) return;

    const st = stateRef.current;
    const mod = activeModule;
    const targets = st.errors
      .filter((e) => e.status === "to_verify_live")
      .slice(0, 4)
      .map((e) => ({ id: e.id, ruleKey: e.ruleKey || e.category, correctText: e.correctText, faultyText: e.faultyText }));

    runningRef.current = true;
    setSessionKind("story");
    setLive(true);
    setPhase("thinking");
    setCoachText("");
    setLiveTranscript("");
    setRevealData(null);

    /* Fix V14 : paires alignées uniquement pour les phrases traduites */
    const pairs = [];
    let emptyStreak = 0;

    try {
      const ac = new AbortController();
      abortRef.current = ac;
      let story;
      try {
        story = await generateStory({
          apiKey: st.settings.apiKey,
          model: st.settings.model,
          level: st.profile.level,
          brief: theme.brief,
          targets,
          seed: String(Date.now()).slice(-6),
          signal: ac.signal
        });
      } finally {
        if (abortRef.current === ac) abortRef.current = null;
      }

      for (let i = 0; i < story.chunks.length && runningRef.current; i++) {
        const chunk = story.chunks[i];
        setProgress({ n: i + 1, max: story.chunks.length });
        setRevealData(null);

        const utt = await speakAndListen(chunk.fr, {
          speakLang: "fr",
          silenceMs: Math.max(2600, st.settings.silenceMs),
          maxMs: 40000
        });
        if (!runningRef.current) break;

        if (utt) {
          pairs.push({
            prompt: `${chunk.fr} (Natural English reference: ${chunk.en})`,
            utterance: utt
          });
          emptyStreak = 0;
        } else {
          emptyStreak += 1;
        }

        setRevealData({
          fr: chunk.fr,
          en: chunk.en,
          said: utt ? utt.transcript : "",
          wavBase64: utt ? utt.wavBase64 : ""
        });
        setPhase("reveal");

        const nextPromise = waitNextReveal();
        if (canTTS) {
          await Promise.race([
            speakText(chunk.en, { voiceURI: st.settings.voiceURI, rate: st.settings.speechRate }),
            nextPromise
          ]);
        }
        if (!runningRef.current) break;
        await nextPromise;
        stopAudioPlayback();

        if (emptyStreak >= 2) {
          setErrMsg("Aucune réponse deux fois de suite : l'histoire s'arrête ici.");
          break;
        }
      }
    } catch (e) {
      if (runningRef.current) setErrMsg(e.message || "Histoire interrompue.");
    }

    runningRef.current = false;
    stopSpeaking();
    stopAudioPlayback();
    setRevealData(null);
    await runAnalysis({
      pairs,
      module: mod,
      targets,
      vocab: [],
      modeTag: "story",
      translation: true
    });
  }

  /* 3. Nouveau mode V14 : Pitch 60 secondes chrono */
  async function startPitch(chosenPrompt) {
    if (useWavMode) unlockAudio();
    setErrMsg("");
    setDebrief(null);
    setView("home");
    if (!requireApiKey()) return;

    const item = chosenPrompt || PITCH_PROMPTS[Math.floor(Math.random() * PITCH_PROMPTS.length)];
    setPitchPrompt(item);
    setPitchSecondsLeft(60);

    const st = stateRef.current;
    const mod = activeModule;
    runningRef.current = true;
    setSessionKind("pitch");
    setLive(true);
    setProgress({ n: 1, max: 1 });
    setLiveTranscript("");

    /* Décompte 60 secondes pendant la prise de parole */
    const startTs = Date.now();
    clearInterval(pitchTimerRef.current);
    pitchTimerRef.current = setInterval(() => {
      const left = Math.max(0, 60 - Math.floor((Date.now() - startTs) / 1000));
      setPitchSecondsLeft(left);
    }, 250);

    let utt = null;
    try {
      utt = await speakAndListen(item.cueFr, {
        speakLang: "fr",
        skipTTS: true,
        silenceMs: Math.max(4000, st.settings.silenceMs),
        noSpeechMs: 18000,
        maxMs: 60000
      });
    } catch (e) {
      if (runningRef.current) setErrMsg(e.message || "Pitch interrompu.");
    }

    clearInterval(pitchTimerRef.current);
    runningRef.current = false;
    stopSpeaking();

    const pairs = utt
      ? [{ prompt: `60-second workplace pitch prompt (French): ${item.cueFr}`, utterance: utt }]
      : [];

    await runAnalysis({
      pairs,
      module: mod,
      targets: [],
      vocab: [],
      modeTag: "pitch",
      pitch: true,
      lastWav: utt ? utt.wavBase64 : ""
    });
  }

  /* 4. Test de placement */
  async function startPlacementTest() {
    if (useWavMode) unlockAudio();
    setErrMsg("");
    setDebrief(null);
    if (!requireApiKey()) return;

    const st = stateRef.current;
    runningRef.current = true;
    setSessionKind("test");
    setView("home");
    setLive(true);
    setCoachText("");
    setLiveTranscript("");

    const utterances = [];
    try {
      for (let i = 0; i < PLACEMENT_TASKS.length && runningRef.current; i++) {
        setProgress({ n: i + 1, max: PLACEMENT_TASKS.length });
        const utt = await speakAndListen(PLACEMENT_TASKS[i].prompt, {
          silenceMs: Math.max(3000, st.settings.silenceMs),
          maxMs: 70000,
          noSpeechMs: 15000
        });
        if (utt) utterances.push({ ...utt, taskIndex: i });
      }
    } catch (e) {
      if (runningRef.current) setErrMsg(e.message || "Test interrompu.");
    }

    runningRef.current = false;
    stopSpeaking();

    const { spokenMs, wordCount, avgLatencyMs } = computeMetrics(utterances);
    if (wordCount < 60) {
      setErrMsg(
        "Le test est trop court pour être mesuré : il faut au moins une soixantaine de mots au total. Recommence quand tu veux."
      );
      setPhase("idle");
      setLive(false);
      return;
    }

    setPhase("analyzing");
    const audioSample = st.settings.audioPronunciation ? pickBestAudioSample(utterances) : "";
    try {
      const transcriptText = utterances
        .map(
          (u) =>
            `Task ${u.taskIndex + 1}: ${PLACEMENT_TASKS[u.taskIndex].prompt}\nLearner: ${u.transcript}`
        )
        .join("\n\n");

      const parts = [{ text: transcriptText }];
      if (audioSample) parts.unshift({ inlineData: { mimeType: "audio/wav", data: audioSample } });

      const analysis = await callGemini({
        apiKey: st.settings.apiKey,
        model: st.settings.model,
        system: buildAnalysisSystemPrompt({
          module: null,
          level: st.profile.level,
          placement: true,
          hasAudioSample: !!audioSample
        }),
        jsonSchema: ANALYSIS_SCHEMA,
        contents: [{ role: "user", parts }]
      });

      const skills = buildSkillProfile(analysis.skills, avgLatencyMs);
      const parsedLvl = parseCefr(analysis.level);
      if (!skills || !parsedLvl) {
        throw new Error("L'analyse n'a pas renvoyé de compétences exploitables. Recommence le test.");
      }

      persist((prev) => {
        const nextErrors = mergeErrors(prev.errors, analysis.errors || [], [], utterances, today);
        const nextVocab = mergeVocab(prev.profile.vocabCards || [], analysis.newWords || [], [], utterances, today);
        const cappedIdx = Math.min(CEFR_LEVELS.indexOf(parsedLvl), CEFR_LEVELS.indexOf("B2"));
        const nextLevel = prev.profile.baseline ? prev.profile.level : CEFR_LEVELS[Math.max(0, cappedIdx)];
        let nextProfile = recordSkillSnapshot(prev.profile, {
          date: today,
          kind: "test",
          level: parsedLvl,
          skills
        });
        nextProfile = {
          ...nextProfile,
          level: nextLevel,
          levelConfidence: prev.profile.baseline ? prev.profile.levelConfidence : "medium",
          totalSpokenMs: (prev.profile.totalSpokenMs || 0) + spokenMs,
          vocabCards: nextVocab
        };
        return {
          ...prev,
          profile: touchActivity(nextProfile, today),
          errors: nextErrors
        };
      });

      setDebrief({
        kind: "test",
        analysis,
        level: parsedLvl,
        skills,
        spokenMs,
        wordCount,
        avgLatencyMs
      });
      onAfterSession && onAfterSession();
    } catch (e) {
      setErrMsg(e.message || "L'analyse du test a échoué.");
    }

    setPhase("idle");
    setLive(false);
  }

  function stopSession() {
    runningRef.current = false;
    clearInterval(pitchTimerRef.current);
    abortRef.current && abortRef.current.abort();
    stopSpeaking();
    stopAudioPlayback();
    recRef.current && recRef.current.stop();
    textResolveRef.current && textResolveRef.current({ transcript: typedText.trim() });
    nextRevealRef.current && nextRevealRef.current();
  }

  function replayCoachSlow() {
    if (!coachText || !canTTS) return;
    speakText(coachText, {
      voiceURI: state.settings.voiceURI,
      rate: 0.78,
      lang: coachLang
    });
  }

  const hideText = state.settings.hideAiText && canTTS;
  const showCoachText = !hideText || textRevealed || sessionKind === "story" || sessionKind === "pitch";
  const dailyGoal = state.settings.dailyGoalMin || 15;
  const ringPct = Math.min(1, todayMin / dailyGoal);
  const topRec = recs[0];
  const greet = greetingForNow(state.settings.userName);
  const remainingMin = Math.max(0, dailyGoal - todayMin);

  /* ================= VUE EN DIRECT ================= */
  if (isLive) {
    const isTest = sessionKind === "test";
    const isStory = sessionKind === "story";
    const isPitch = sessionKind === "pitch";
    const isAnalyzing = phase === "analyzing";

    return (
      <div>
        {errMsg ? <div className="ag-alert">{errMsg}</div> : null}
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <span className="ag-kicker gold">
            {isTest
              ? "Test de niveau"
              : isStory
                ? "Histoire à traduire"
                : isPitch
                  ? "Pitch 60 secondes"
                  : theme.label}
            {progress.max > 0 && !isAnalyzing ? ` · ${progress.n} / ${progress.max}` : ""}
          </span>
          <span className="ag-kicker">
            {phase === "thinking"
              ? "Préparation..."
              : phase === "speaking"
                ? "Écoute..."
                : phase === "listening"
                  ? state.settings.pushToTalk
                    ? "Micro ouvert (manuel)"
                    : "À toi"
                  : phase === "transcribing"
                    ? "Transcription..."
                    : phase === "reveal"
                      ? "Correction"
                      : "Bilan en cours..."}
          </span>
        </div>

        {progress.max > 1 && (
          <div className="ag-dots" aria-hidden="true">
            {Array.from({ length: progress.max }).map((_, i) => (
              <i key={i} className={i < progress.n ? "on" : ""} />
            ))}
          </div>
        )}

        {isPitch && !isAnalyzing && (
          <div style={{ marginTop: 12 }}>
            <div className={`ag-timer${pitchSecondsLeft <= 10 ? " low" : ""}`}>
              {String(Math.floor(pitchSecondsLeft / 60)).padStart(1, "0")}:
              {String(pitchSecondsLeft % 60).padStart(2, "0")}
            </div>
            <div className="ag-card" style={{ marginTop: 10 }}>
              <div className="ag-kicker gold">{pitchPrompt.context}</div>
              <div className="ag-h" style={{ marginTop: 4 }}>{pitchPrompt.title}</div>
              <div className="ag-note ink">{pitchPrompt.cueFr}</div>
              <div className="ag-note" style={{ marginTop: 6 }}>{pitchPrompt.hint}</div>
            </div>
          </div>
        )}

        {!isPitch && (
          <div style={{ marginTop: 18 }}>
            {showCoachText ? (
              <div className="ag-coach">{coachText || (isAnalyzing ? "Analyse de ta séance..." : "...")}</div>
            ) : (
              <div className="ag-card">
                <div className="ag-note">Texte masqué — concentre-toi sur l'écoute.</div>
                <div className="ag-row" style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="ag-btn ghost sm"
                    onClick={() => setTextRevealed(true)}
                  >
                    Afficher le texte
                  </button>
                </div>
              </div>
            )}

            {canTTS && coachText && !isAnalyzing && phase !== "reveal" && (
              <div className="ag-row" style={{ marginTop: 10 }}>
                <button type="button" className="ag-btn ghost sm" onClick={replayCoachSlow}>
                  Répéter lentement (0,8×)
                </button>
                {hideText && !textRevealed && (
                  <button
                    type="button"
                    className="ag-btn ghost sm"
                    onClick={() => setTextRevealed(true)}
                  >
                    Voir le texte
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {phase === "reveal" && revealData ? (
          <div className="ag-card" style={{ marginTop: 16 }}>
            <div className="ag-kicker">Ta version</div>
            <div className="ag-note ink" style={{ marginTop: 4 }}>
              {revealData.said || "Tu n'as rien dit sur cette phrase."}
            </div>

            <div className="ag-kicker gold" style={{ marginTop: 14 }}>
              Version naturelle
            </div>
            <div className="ag-cue" style={{ marginTop: 4 }}>
              {revealData.en}
            </div>

            <div className="ag-ab">
              {canTTS && (
                <>
                  <button
                    type="button"
                    className="ag-btn ghost sm"
                    onClick={() =>
                      speakText(revealData.en, {
                        voiceURI: state.settings.voiceURI,
                        rate: state.settings.speechRate
                      })
                    }
                  >
                    Écouter (1×)
                  </button>
                  <button
                    type="button"
                    className="ag-btn ghost sm"
                    onClick={() =>
                      speakText(revealData.en, { voiceURI: state.settings.voiceURI, rate: 0.78 })
                    }
                  >
                    Lentement (0,8×)
                  </button>
                </>
              )}
              {revealData.wavBase64 && (
                <button
                  type="button"
                  className="ag-btn ghost sm"
                  onClick={() => playWavBase64(revealData.wavBase64)}
                >
                  Réécouter ma prise
                </button>
              )}
            </div>

            <div className="ag-row" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="ag-btn wide"
                onClick={() => nextRevealRef.current && nextRevealRef.current()}
              >
                {progress.n >= progress.max ? "Voir le bilan" : "Phrase suivante"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <Waves on={phase === "listening" || phase === "speaking"} />

            {inputMode === "voice" ? (
              <div className="ag-card ag-transcript">
                <div className="ag-row between" style={{ marginBottom: 6 }}>
                  <span className="ag-kicker">Ta réponse</span>
                  {lastLatency != null && (
                    <span className="ag-kicker">
                      Réactivité {(lastLatency / 1000).toFixed(1).replace(".", ",")} s
                    </span>
                  )}
                </div>
                <p className="ag-you">
                  {liveTranscript}
                  {phase === "listening" && <span className="ag-caret" />}
                </p>
                {phase === "listening" && state.settings.pushToTalk && (
                  <div className="ag-ptt-hint">Mode Push-to-Talk actif : prends ton temps puis valide.</div>
                )}
              </div>
            ) : (
              phase === "listening" && (
                <div className="ag-card">
                  <textarea
                    className="ag-input"
                    value={typedText}
                    onChange={(e) => setTypedText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        submitTyped();
                      }
                    }}
                    placeholder="Écris ta réponse en anglais..."
                  />
                  <div className="ag-row" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="ag-btn wide"
                      disabled={!typedText.trim()}
                      onClick={submitTyped}
                    >
                      Envoyer
                    </button>
                  </div>
                </div>
              )
            )}
          </>
        )}

        {!isAnalyzing && (
          <div className="ag-actions">
            {phase === "listening" && inputMode === "voice" && (
              <button
                type="button"
                className="ag-btn"
                onClick={() => recRef.current && recRef.current.stop()}
              >
                J'ai fini
              </button>
            )}
            <button
              type="button"
              className="ag-round"
              onClick={stopSession}
              aria-label="Terminer la séance"
              title="Terminer"
            >
              <i />
            </button>
          </div>
        )}
      </div>
    );
  }

  /* ================= INTRO TEST DE NIVEAU ================= */
  if (view === "testintro") {
    return (
      <div>
        <div className="ag-kicker gold" style={{ marginTop: 14 }}>
          Évaluation initiale
        </div>
        <h1 className="ag-title">
          Mesurer ton <em>point de départ</em>
        </h1>
        <p className="ag-sub">
          Quatre prises de parole courtes (3 à 4 minutes). L'app établit ton profil sur 8 compétences CECRL pour mesurer ta progression réelle.
        </p>

        <div className="ag-card ag-steps" style={{ marginTop: 16 }}>
          {PLACEMENT_TASKS.map((t) => (
            <div className="ag-step" key={t.n}>
              <div className="r">{t.n}</div>
              <div className="t">
                <b>{t.title}</b>
                <span>{t.hint}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="ag-row" style={{ marginTop: 16 }}>
          <button type="button" className="ag-btn wide" onClick={startPlacementTest}>
            Commencer le test
          </button>
          <button type="button" className="ag-linkbtn" onClick={() => setView("home")}>
            Plus tard
          </button>
        </div>
      </div>
    );
  }

  /* ================= SÉLECTEUR PITCH 60s ================= */
  if (view === "pitchpick") {
    return (
      <div>
        <div className="ag-kicker gold" style={{ marginTop: 14 }}>
          Micro-séance · 60 secondes
        </div>
        <h1 className="ag-title">
          Pitch <em>pro</em>
        </h1>
        <p className="ag-sub">
          Choisis un scénario ou lance-en un au hasard. 1 minute pour convaincre en anglais, suivi d'un bilan express.
        </p>

        <div className="ag-row" style={{ marginTop: 14, marginBottom: 14 }}>
          <button type="button" className="ag-btn wide" onClick={() => startPitch(null)}>
            Scénario au hasard (60 s)
          </button>
        </div>

        {PITCH_PROMPTS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="ag-lesson"
            style={{ width: "100%", textAlign: "left", color: "var(--ink)" }}
            onClick={() => startPitch(p)}
          >
            <div className="ag-kicker gold">{p.context}</div>
            <div className="ag-obj-title">{p.title}</div>
            <div className="ag-note">{p.cueFr}</div>
          </button>
        ))}

        <button type="button" className="ag-linkbtn" onClick={() => setView("home")}>
          Retour à l'accueil
        </button>
      </div>
    );
  }

  /* ================= DÉBRIEF DE FIN DE SÉANCE ================= */
  if (debrief) {
    const a = debrief.analysis;
    const errs = a.errors || [];
    const pronTips = (a.pronunciationTips || []).filter((t) => typeof t === "string" && t.trim());
    const inHotReplay = hotQueue.length > 0 && !hotDone;
    const curHot = inHotReplay ? hotQueue[hotIdx] : null;

    return (
      <div>
        <Seal />
        <div className="ag-center" style={{ marginTop: 12 }}>
          <div className="ag-kicker gold">
            {debrief.kind === "test"
              ? `Niveau estimé : ${debrief.level}`
              : debrief.kind === "pitch"
                ? "Pitch 60 s terminé"
                : debrief.kind === "story"
                  ? "Histoire terminée"
                  : a.objectiveAchieved
                    ? "Objectif atteint"
                    : "Séance terminée"}
          </div>
          <h1 className="ag-title">
            {debrief.kind === "test" ? "Profil enregistré" : "Beau travail"}
          </h1>
          <p className="ag-sub">{a.objectiveFeedbackFr || "Séance analysée et intégrée à ton suivi."}</p>
        </div>

        <div className="ag-stats">
          <div className="ag-stat">
            <b>{formatSpoken(debrief.spokenMs)}</b>
            <span>Parlé</span>
          </div>
          <div className="ag-stat">
            <b>{debrief.wordCount}</b>
            <span>Mots</span>
          </div>
          <div className="ag-stat">
            <b>
              {debrief.avgLatencyMs != null
                ? `${(debrief.avgLatencyMs / 1000).toFixed(1).replace(".", ",")} s`
                : "—"}
            </b>
            <span>Réactivité</span>
          </div>
        </div>

        {debrief.wavBase64 && (
          <div className="ag-card">
            <div className="ag-row between">
              <div>
                <div className="ag-kicker gold">Réécoute de ta prise</div>
                <div className="ag-note">Écoute ton débit et ton intonation à froid.</div>
              </div>
              <button
                type="button"
                className="ag-btn ghost sm"
                onClick={() => playWavBase64(debrief.wavBase64)}
              >
                Réécouter
              </button>
            </div>
          </div>
        )}

        {pronTips.length > 0 && (
          <div className="ag-pron" style={{ marginBottom: 14 }}>
            <div className="ag-kicker gold">Prononciation & rythme (audio)</div>
            <ul>
              {pronTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Mini-round "Rejoue tes erreurs à chaud" */}
        {inHotReplay && curHot ? (
          <div style={{ marginTop: 14 }}>
            <div className="ag-row between" style={{ marginBottom: 8 }}>
              <span className="ag-kicker gold">
                Rejoue à chaud · {hotIdx + 1} / {hotQueue.length}
              </span>
              <button
                type="button"
                className="ag-btn ghost sm"
                onClick={() => {
                  setHotQueue([]);
                  setHotDone(false);
                }}
              >
                Fermer
              </button>
            </div>
            <DrillCard
              cue={curHot.reformulationChallenge || curHot.drillCueFr || curHot.correctText}
              target={curHot.drillTargetEn || curHot.correctText}
              note={curHot.note}
              settings={state.settings}
              onJudge={() => {
                if (hotIdx + 1 >= hotQueue.length) {
                  setHotDone(true);
                } else {
                  setHotIdx((i) => i + 1);
                }
              }}
              onSkip={() => {
                if (hotIdx + 1 >= hotQueue.length) setHotDone(true);
                else setHotIdx((i) => i + 1);
              }}
            />
          </div>
        ) : (
          <>
            {hotDone && (
              <div className="ag-ok">
                Bravo ! Tes corrections sont ancrées à chaud et ajoutées à tes révisions espacées.
              </div>
            )}

            {(a.strengths || []).length > 0 && (
              <div className="ag-card">
                <div className="ag-kicker gold">Points forts</div>
                <ul className="ag-list" style={{ marginTop: 8 }}>
                  {a.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {errs.length > 0 && (
              <div className="ag-card">
                <div className="ag-row between" style={{ marginBottom: 10 }}>
                  <span className="ag-kicker gold">À corriger ({errs.length})</span>
                  {!hotDone && (
                    <button
                      type="button"
                      className="ag-btn sm"
                      onClick={() => {
                        setHotQueue(errs.slice(0, 3));
                        setHotIdx(0);
                        setHotDone(false);
                      }}
                    >
                      Rejouer à chaud
                    </button>
                  )}
                </div>

                {errs.map((e, i) => (
                  <div className="ag-item ag-fix" key={i}>
                    <div className="ag-item-main">
                      <div className="ag-tag">{CATEGORIES[e.category] || e.category}</div>
                      <div className="was">{e.faultyText}</div>
                      <div className="now">{e.correctText}</div>
                      {e.note ? (
                        <div className="ag-note" style={{ marginTop: 6 }}>
                          {e.note}
                        </div>
                      ) : null}
                      {e.reformulationChallenge ? (
                        <div className="ag-note ink" style={{ marginTop: 6 }}>
                          Défi : {e.reformulationChallenge}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(a.newWords || []).length > 0 && (
              <div className="ag-card">
                <div className="ag-kicker gold">Vocabulaire ajouté ({a.newWords.length})</div>
                {a.newWords.map((w, i) => (
                  <div className="ag-item" key={i}>
                    <div className="ag-item-main">
                      <b>{w.word}</b> — <span className="ag-note">{w.meaningFr}</span>
                      {w.exampleEn ? <div className="ag-note ink">{w.exampleEn}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <div className="ag-row" style={{ marginTop: 14 }}>
          <button type="button" className="ag-btn wide" onClick={() => setDebrief(null)}>
            Retour à l'accueil
          </button>
        </div>
      </div>
    );
  }

  /* ================= ACCUEIL ================= */
  return (
    <div>
      {errMsg ? <div className="ag-alert">{errMsg}</div> : null}

      <h1 className="ag-greet">
        {greet.hello}
        {greet.name ? (
          <>
            , <em>{greet.name}</em>
          </>
        ) : (
          ""
        )}
      </h1>
      <p className="ag-sub">
        {remainingMin > 0
          ? `Encore ${remainingMin} min pour ton objectif du jour (${todayMin} / ${dailyGoal} min).`
          : `Objectif du jour atteint (${todayMin} min). Continue à ton rythme.`}
      </p>

      <div className="ag-orbwrap">
        <Orb
          label="Parler"
          sub={`${theme.label} · ${state.profile.level}`}
          ring={ringPct}
          onClick={startConversation}
          ariaLabel="Démarrer une conversation en anglais"
        />
      </div>

      {/* Modes rapides : Histoire à traduire & Pitch 60s */}
      <div className="ag-mode-grid">
        <button type="button" className="ag-mode-card" onClick={startStory}>
          <span className="ag-kicker gold">Traduction orale</span>
          <b>Histoire à traduire</b>
          <span>6 phrases en français → dis-les en anglais naturel.</span>
        </button>
        <button type="button" className="ag-mode-card" onClick={() => setView("pitchpick")}>
          <span className="ag-kicker gold">Express · 60 s</span>
          <b>Pitch pro</b>
          <span>1 minute chrono sur un vrai sujet data / management.</span>
        </button>
      </div>

      {/* Mot du jour + Révisions */}
      <div className="ag-two" style={{ marginTop: 12 }}>
        <div className="ag-card" style={{ flex: 1 }}>
          <div className="ag-row between">
            <span className="ag-kicker gold">Mot du jour</span>
            {canTTS && (
              <button
                type="button"
                className="ag-play"
                aria-label="Écouter le mot du jour"
                onClick={() =>
                  speakText(wordOfDay.word, {
                    voiceURI: state.settings.voiceURI,
                    rate: state.settings.speechRate
                  })
                }
              >
                <Icon name="play" />
              </button>
            )}
          </div>
          <div className="ag-word">{wordOfDay.word}</div>
          <div className="ag-note" style={{ marginTop: 4 }}>
            {wordOfDay.meaningFr}
          </div>
        </div>

        <button
          type="button"
          className="ag-card"
          style={{ flex: 1, textAlign: "left", color: "var(--ink)" }}
          onClick={() => goTab("review")}
        >
          <span className="ag-kicker gold">À réviser</span>
          <div className="ag-figure">{dueCount}</div>
          <div className="ag-note" style={{ marginTop: 4 }}>
            {dueCount > 0 ? "Cartes prêtes aujourd'hui" : "Tout est à jour"}
          </div>
        </button>
      </div>

      {!hasBaseline && (
        <button
          type="button"
          className="ag-reco"
          style={{ marginBottom: 12 }}
          onClick={() => setView("testintro")}
        >
          <div className="t">
            <div className="k">Recommandé · 3 min</div>
            <div>Faire ton test de niveau initial</div>
            <div className="m">Établit ton radar sur 8 compétences CECRL.</div>
          </div>
        </button>
      )}

      {topRec && (
        <button
          type="button"
          className="ag-reco"
          style={{ marginBottom: 12 }}
          onClick={() => goTab("course")}
        >
          <div className="t">
            <div className="k">Cours conseillé</div>
            <div>{topRec.course.title}</div>
            <div className="m">{topRec.reason}</div>
          </div>
        </button>
      )}

      {/* Options de séance */}
      <button
        type="button"
        className="ag-linkbtn"
        onClick={() => setShowOptions((v) => !v)}
      >
        {showOptions ? "Masquer les options de séance" : "Options de séance (thème, module, micro)"}
      </button>

      {showOptions && (
        <div className="ag-card" style={{ marginTop: 6 }}>
          <div className="ag-kicker">Thème</div>
          <div className="ag-chips" style={{ marginTop: 8, marginBottom: 14 }}>
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className="ag-chip"
                data-on={theme.id === t.id ? "1" : "0"}
                onClick={() => setTheme(t)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <label className="ag-field">
            <span>Objectif pédagogique</span>
            <select value={selectedModId} onChange={(e) => setSelectedModId(e.target.value)}>
              <option value="auto">Automatique ({activeModule.title})</option>
              {curriculum.map((m) => (
                <option key={m.id} value={m.id} disabled={!m.prereqsMet && !m.mastered}>
                  {m.level} — {m.title} {m.mastered ? "✓" : m.prereqsMet ? `(${m.distinctContexts}/${m.requiredContexts})` : "(verrouillé)"}
                </option>
              ))}
            </select>
          </label>

          <div className="ag-row between">
            <label className="ag-check" style={{ marginBottom: 0 }}>
              <input
                type="checkbox"
                checked={!!state.settings.pushToTalk}
                onChange={(e) =>
                  persist((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, pushToTalk: e.target.checked }
                  }))
                }
              />
              <span>Push-to-Talk (bouton « J'ai fini »)</span>
            </label>

            {canVoice && (
              <button
                type="button"
                className="ag-btn ghost sm"
                onClick={() => setInputMode((m) => (m === "voice" ? "text" : "voice"))}
              >
                Mode : {inputMode === "voice" ? "Voix" : "Écrit"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
