import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  CATEGORIES,
  COACH_PERSONAS,
  SKILLS,
  evaluateCurriculumProgress,
  getWordOfTheDay,
  markActivity,
  normalizeLevel,
  normalizeSkills,
  reconcileLiveVerification,
  reconcileVocabCards,
  buildWordCard,
  wordCardId,
  normText,
  recordSkillSnapshot,
  selectAdaptiveModule,
  updateLevelEvidence,
  VALID_LEVELS,
} from "../pedagogy.js";
import { THEMES, ANALYSIS_SCHEMA, callGemini, transcribeWav, generateStory, generateDrills, buildCoachSystem, buildAnalysisSystem, buildDialogueScript } from "../gemini.js";
import { getSR, canSpeak, speak, cancelSpeech, listen, speechErrorMessage, needsRecorder, canRecord, unlockAudio, recordTurn } from "../speech.js";
import { fmtSpoken } from "../format.js";
import { Orb, Waves, Seal } from "../components/ui.jsx";
import { SPEAKING_TASKS } from "../bank.js";
import { saveSection, finalizeDiagnostic } from "../assess.js";
import { rankScenarios, scenarioModule, scenarioTheme } from "../scenarios.js";
import { UNITS, buildPath, buildDailyPlan, missionModule, markDay } from "../units.js";
import Diagnostic from "./DiagnosticTab.jsx";
import ListeningDaily from "./ListeningDaily.jsx";
import DayRecap from "./DayRecap.jsx";
import FluencyDrill, { fluencyModule } from "./FluencyDrill.jsx";
import { applyObservation, applyMeasure, ensureAbility, challengeLevel, describeTheta, levelIdx as abLevelIdx, overallTheta, weakestDomain, checkDue as abilityCheckDue, DOMAINS } from "../ability.js";
import WeeklyCheck from "./WeeklyCheck.jsx";
import SoundCheck from "./SoundCheck.jsx";
import { DAILY_TOPICS, DAILY_MAX_TURNS, pickTopic, dailyRate, dailyModule, buildDailySystem, dailyOpening } from "../daily.js";
import Shadow from "../components/Shadow.jsx";
import { computeSpeechMetrics, METRIC_DEFS, metricStatus, averageMetric } from "../metrics.js";
import { buildWeaknessProfile, coachFocus, unitBoost, unitReason, STRUCTURE_PATTERNS, prepFrames } from "../weakness.js";

const OPENING = "Start the conversation naturally with a brief opening and one question aligned with the session objective.";

function greeting(name) {
  const h = new Date().getHours();
  const hello = h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
  return { hello, name: (name || "").trim() };
}

/* Niveau oral observé : moyenne des compétences de production jugées sur la transcription. */
function oralTheta(skills, level) {
  const keys = ["construction", "grammar", "vocabulary", "idiomatic", "fluency", "argumentation"];
  const vals = skills ? keys.map((k) => skills[k]).filter(Boolean).map(abLevelIdx) : [];
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : abLevelIdx(level || "B1");
}

/* Zone de progression orale : un cran au-dessus du niveau mesuré, sauf si les dernières séances ont été difficiles. */
function speakingChallenge(st, today) {
  const ab = ensureAbility(st.profile, today).ability;
  const recent = st.sessions.filter((x) => !x.analysisFailed).slice(-4);
  const rate = recent.length >= 2 ? recent.filter((x) => x.objectiveAchieved).length / recent.length : null;
  return { level: describeTheta(ab.domains.speaking.theta).level, challenge: challengeLevel(ab.domains.speaking.theta, rate) };
}

export default function TalkTab({ state, persist, today, goTab, setLive, dueCount, todayMin, view, setView, launch, setLaunch, openUnit }) {
  const useRecorder = needsRecorder();
  const speechInput = Boolean(getSR()) || canRecord();
  const speechOutput = canSpeak();

  const [selectedModuleId, setSelectedModuleId] = useState("auto");
  const [theme, setTheme] = useState(THEMES[0]);
  const [inputMode, setInputMode] = useState(speechInput ? "voice" : "text");
  const [phase, setPhase] = useState("idle");
  const [kind, setKind] = useState("session");
  const [aiLine, setAiLine] = useState("");
  const [revealLine, setRevealLine] = useState(false);
  const [partial, setPartial] = useState("");
  const [latency, setLatency] = useState(null);
  const [debrief, setDebrief] = useState(null);
  const [errMsg, setErrMsg] = useState("");
  const [typed, setTyped] = useState("");
  const [turnInfo, setTurnInfo] = useState({ n: 0, max: 0 });
  const [reveal, setReveal] = useState(null);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveGoals, setLiveGoals] = useState([]);
  const [prep, setPrep] = useState(null);
  const [dailyText, setDailyText] = useState(false);
  const [dailyTopic, setDailyTopic] = useState(null);
  const [dailyLog, setDailyLog] = useState([]);
  const [dailyStart, setDailyStart] = useState(0);
  const [, setDailyTick] = useState(0);
  const repeatRef = useRef(null);
  const [prepLeft, setPrepLeft] = useState(60);
  const [diagStart, setDiagStart] = useState("hub");
  const nextResolverRef = useRef(null);

  const runningRef = useRef(false);
  const listenerRef = useRef(null);
  const abortRef = useRef(null);
  const typedResolverRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const modeRef = useRef(inputMode);
  modeRef.current = inputMode;

  const curriculum = useMemo(() => evaluateCurriculumProgress(state.sessions, state.errors), [state.sessions, state.errors]);
  const activeModule = useMemo(() => {
    if (selectedModuleId === "auto") return selectAdaptiveModule(state.errors, state.sessions, state.profile.level);
    return curriculum.find((m) => m.id === selectedModuleId) || curriculum[0];
  }, [selectedModuleId, state.errors, state.sessions, state.profile.level, curriculum]);

  const wotd = useMemo(() => getWordOfTheDay(today), [today]);
  const live = phase !== "idle";
  const hasBaseline = Boolean(state.profile.baseline);

  useEffect(
    () => () => {
      runningRef.current = false;
      if (abortRef.current) abortRef.current.abort();
      if (listenerRef.current) listenerRef.current.stop();
      if (typedResolverRef.current) typedResolverRef.current({ transcript: "" });
      if (nextResolverRef.current) nextResolverRef.current();
      cancelSpeech();
    },
    []
  );

  // Écran allumé pendant une séance (sinon le téléphone se met en veille en pleine conversation).
  useEffect(() => {
    if (!live || typeof navigator === "undefined" || !navigator.wakeLock) return undefined;
    let lock = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        if (document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen");
        if (cancelled && lock) lock.release();
      } catch {
        /* refusé ou non pris en charge */
      }
    };
    acquire();
    const onVis = () => {
      if (document.visibilityState === "visible") acquire();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      if (lock) lock.release().catch(() => {});
    };
  }, [live]);

  // Minute de préparation avant un jeu de rôle ou une mission.
  useEffect(() => {
    if (view !== "prep") return undefined;
    setPrepLeft(60);
    const t = setInterval(() => setPrepLeft((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [view]);

  // Actions lancées depuis les autres onglets (plan du jour, parcours).
  useEffect(() => {
    if (!launch || phase !== "idle") return;
    const l = launch;
    setLaunch(null);
    if (l.type === "mission") {
      const unit = UNITS.find((u) => u.id === l.unitId);
      if (unit) prepareMission(unit);
    } else if (l.type === "free") startSession();
    else if (l.type === "story") startStory();
    else if (l.type === "drills") startStory("drills");
    else if (l.type === "listen") setView("listen");
    else if (l.type === "recap") setView("recap");
    else if (l.type === "fluency") setView("fluency");
    else if (l.type === "check") setView("check");
    else if (l.type === "sound") setView("sound");
    else if (l.type === "daily") setView("daily");
    else if (l.type === "diag") {
      setDiagStart("hub");
      setView("diag");
    }
  }, [launch]);

  const waitForTyped = () =>
    new Promise((resolve) => {
      typedResolverRef.current = (value) => {
        typedResolverRef.current = null;
        resolve(value);
      };
    });

  function submitTyped() {
    const text = typed.trim();
    if (!text || !typedResolverRef.current) return;
    setTyped("");
    typedResolverRef.current({ transcript: text, latencyMs: null, durationMs: 0 });
  }

  // Dit la consigne du coach, puis recueille la réponse (voix ou texte). Renvoie l'énoncé ou null.
  async function captureAnswer(line, opts = {}) {
    const s = stateRef.current;
    setAiLine(line);
    setRevealLine(false);
    if (speechOutput) {
      setPhase("speaking");
      setPartial("");
      await speak(line, { voiceURI: s.settings.voiceURI, rate: opts.rate || s.settings.speechRate, lang: opts.speakLang || "en" });
      if (!runningRef.current || (repeatRef && repeatRef.current)) return null;
    }
    setPhase("listening");
    setLatency(null);
    // Petite vibration : le micro est ouvert, à toi de parler.
    if (modeRef.current === "voice" && typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(25);
    if (modeRef.current === "voice" && speechInput && useRecorder) {
      const rec = recordTurn({
        silenceMs: opts.silenceMs || s.settings.silenceMs,
        noSpeechMs: opts.noSpeechMs || 12000,
        maxMs: opts.maxMs || 45000,
        onFirstWord: (ms) => setLatency(ms),
      });
      listenerRef.current = rec;
      setPartial("Je t'écoute...");
      const got = await rec.promise;
      listenerRef.current = null;
      if (got.error) {
        setErrMsg(speechErrorMessage(got.error));
        setInputMode("text");
        modeRef.current = "text";
        runningRef.current = false;
        return null;
      }
      if (!got.wavBase64) {
        setPartial("");
        return null;
      }
      setPartial("Transcription en cours...");
      try {
        const text = await transcribeWav({ apiKey: s.settings.apiKey, model: s.settings.model, wavBase64: got.wavBase64 });
        setPartial(text);
        return text ? { transcript: text, latencyMs: got.latencyMs, durationMs: got.durationMs } : null;
      } catch (e) {
        setErrMsg(e.message || "Transcription impossible.");
        return null;
      }
    }
    if (modeRef.current === "voice" && speechInput) {
      const l = listen({
        lang: s.settings.recognitionLang,
        silenceMs: opts.silenceMs || s.settings.silenceMs,
        noSpeechMs: opts.noSpeechMs || 12000,
        maxMs: opts.maxMs || 45000,
        onPartial: setPartial,
        onFirstWord: (ms) => setLatency(ms),
      });
      listenerRef.current = l;
      const spoken = await l.promise;
      listenerRef.current = null;
      if (spoken.error) {
        setErrMsg(speechErrorMessage(spoken.error));
        setInputMode("text");
        modeRef.current = "text";
        runningRef.current = false;
        return spoken.transcript ? spoken : null;
      }
      return spoken.transcript ? spoken : null;
    }
    setPartial("");
    const spoken = await waitForTyped();
    return spoken && spoken.transcript ? spoken : null;
  }

  function requireKey() {
    const s = stateRef.current;
    if (!s.settings.apiKey || !s.settings.apiKey.trim()) {
      setErrMsg("Renseigne ta clé API Gemini dans Réglages avant de démarrer.");
      goTab("settings");
      return false;
    }
    return true;
  }

  function summarize(utterances) {
    const spokenMs = utterances.reduce((acc, u) => acc + (u.durationMs || 0), 0);
    const wordCount = utterances.reduce((acc, u) => acc + u.transcript.trim().split(/\s+/).filter(Boolean).length, 0);
    const lats = utterances.map((u) => u.latencyMs).filter((x) => typeof x === "number");
    const avgLatencyMs = lats.length ? Math.round(lats.reduce((a, b) => a + b, 0) / lats.length) : null;
    return { spokenMs, wordCount, avgLatencyMs };
  }

  /* ---------------------------- Session ---------------------------- */
  async function startSession(opts = {}) {
    if (useRecorder) unlockAudio();
    setErrMsg("");
    setDebrief(null);
    setView("home");
    if (!requireKey()) return;
    const s = stateRef.current;
    const maxTurns = Math.max(3, Number(s.settings.sessionTurns) || 10);
    const persona = COACH_PERSONAS.find((p) => p.id === s.settings.personaId) || COACH_PERSONAS[0];
    const module = opts.module || activeModule;
    const targets = s.errors
      .filter((e) => e.status === "to_verify_live")
      .slice(0, 6)
      .map((e) => ({ id: e.id, ruleKey: e.ruleKey || e.category, correctText: e.correctText, faultyText: e.faultyText }));
    const vocab = (s.profile.vocabCards || [])
      .filter((v) => v.status === "to_verify_live")
      .slice(0, 6)
      .map((v) => ({ id: v.id, word: v.word, meaningFr: v.meaningFr }));
    const weak = buildWeaknessProfile({ sessions: s.sessions, errors: s.errors, vocabCards: s.profile.vocabCards || [], pronunciation: s.profile.pronunciation || [] });
    const sessionTheme = opts.theme || theme;
    const zone = speakingChallenge(s, today);
    const coachSystem = buildCoachSystem({ persona, correctionMode: s.settings.correctionMode, theme: sessionTheme, module, level: zone.level, targets, vocab, focus: coachFocus(weak), challenge: zone.challenge });

    runningRef.current = true;
    setKind("session");
    setLiveTitle(opts.title || (opts.module ? opts.module.title : ""));
    setLiveGoals(opts.objectives || []);
    setLive(true);
    setPhase("thinking");
    setAiLine("");
    setPartial("");

    const history = [{ role: "user", text: OPENING }];
    const aiTurns = [];
    const utterances = [];
    let silentStreak = 0;

    try {
      for (let turn = 0; turn < maxTurns && runningRef.current; turn++) {
        setTurnInfo({ n: turn + 1, max: maxTurns });
        setPhase("thinking");
        const controller = new AbortController();
        abortRef.current = controller;
        let reply;
        try {
          reply = await callGemini({
            apiKey: s.settings.apiKey,
            model: s.settings.model,
            system: coachSystem,
            contents: history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
            temperature: 0.78,
            signal: controller.signal,
          });
        } finally {
          if (abortRef.current === controller) abortRef.current = null;
        }
        if (!runningRef.current) break;
        aiTurns.push(reply);
        history.push({ role: "model", text: reply });

        const spoken = await captureAnswer(reply);
        if (spoken) {
          utterances.push(spoken);
          history.push({ role: "user", text: spoken.transcript });
          silentStreak = 0;
        } else if (runningRef.current) {
          history.push({ role: "user", text: "(no answer)" });
          silentStreak += 1;
          if (silentStreak >= 2) {
            setErrMsg("Aucune réponse deux fois de suite : la session s'arrête ici.");
            break;
          }
        }
      }
    } catch (e) {
      if (runningRef.current) setErrMsg(e.message || "Session interrompue.");
    }
    runningRef.current = false;
    cancelSpeech();
    await finishSession({ utterances, aiTurns, module, targets, vocab, mode: sessionTheme.id });
  }

  /* ----------------------- Histoire à traduire ---------------------- */
  const waitForNext = () =>
    new Promise((resolve) => {
      nextResolverRef.current = () => {
        nextResolverRef.current = null;
        resolve();
      };
    });

  async function startStory(variant = "story") {
    if (useRecorder) unlockAudio();
    setErrMsg("");
    setDebrief(null);
    setView("home");
    if (!requireKey()) return;
    const s = stateRef.current;
    const module = activeModule;
    const targets = s.errors
      .filter((e) => e.status === "to_verify_live")
      .slice(0, 4)
      .map((e) => ({ id: e.id, ruleKey: e.ruleKey || e.category, correctText: e.correctText, faultyText: e.faultyText }));
    const vocab = [];

    runningRef.current = true;
    setKind(variant === "drills" ? "drills" : "story");
    setLiveGoals([]);
    setLive(true);
    setPhase("thinking");
    setAiLine("");
    setPartial("");
    setReveal(null);

    const aiTurns = [];
    const utterances = [];
    let silentStreak = 0;

    try {
      const controller = new AbortController();
      abortRef.current = controller;
      let story;
      try {
        if (variant === "drills") {
          const weak = buildWeaknessProfile({ sessions: s.sessions, errors: s.errors, vocabCards: s.profile.vocabCards || [], pronunciation: s.profile.pronunciation || [] });
          story = await generateDrills({
            apiKey: s.settings.apiKey,
            model: s.settings.model,
            level: speakingChallenge(s, today).level,
            focus: weak.top.map((w) => `${w.title} (${w.advice})`),
            words: weak.gaps.slice(0, 6).map((g) => g.word),
            signal: controller.signal,
          });
        } else {
          story = await generateStory({
            apiKey: s.settings.apiKey,
            model: s.settings.model,
            level: speakingChallenge(s, today).level,
            brief: theme.brief,
            targets,
            seed: String(Date.now()).slice(-6),
            signal: controller.signal,
          });
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
      for (let i = 0; i < story.chunks.length && runningRef.current; i++) {
        const chunk = story.chunks[i];
        setTurnInfo({ n: i + 1, max: story.chunks.length });
        setReveal(null);
        const spoken = await captureAnswer(chunk.fr, { speakLang: "fr", silenceMs: Math.max(2600, s.settings.silenceMs), maxMs: 40000 });
        if (!runningRef.current) break;
        if (spoken) {
          aiTurns.push(`${chunk.fr}\n(Natural English reference: ${chunk.en})`);
          utterances.push(spoken);
          silentStreak = 0;
        } else {
          silentStreak += 1;
        }
        setReveal({ fr: chunk.fr, en: chunk.en, said: spoken ? spoken.transcript : "" });
        setPhase("reveal");
        const nextTap = waitForNext();
        if (speechOutput) await Promise.race([speak(chunk.en, { voiceURI: s.settings.voiceURI, rate: s.settings.speechRate }), nextTap]);
        if (!runningRef.current) break;
        await nextTap;
        if (silentStreak >= 2) {
          setErrMsg("Aucune réponse deux fois de suite : l'histoire s'arrête ici.");
          break;
        }
      }
    } catch (e) {
      if (runningRef.current) setErrMsg(e.message || "Histoire interrompue.");
    }
    runningRef.current = false;
    cancelSpeech();
    setReveal(null);
    await finishSession({ utterances, aiTurns, module, targets, vocab, translation: true, mode: variant });
  }

  /* ------------------- Dialogue du jour : oral uniquement ------------------ */
  async function startDaily(topicId = "day") {
    if (useRecorder) unlockAudio();
    setErrMsg("");
    setDebrief(null);
    setView("home");
    if (!requireKey()) return;
    const s = stateRef.current;
    const topic = pickTopic(topicId, s.settings.interests || []);
    const weak = buildWeaknessProfile({ sessions: s.sessions, errors: s.errors, vocabCards: s.profile.vocabCards || [], pronunciation: s.profile.pronunciation || [] });
    const zone = speakingChallenge(s, today);
    const name = (s.settings.userName || "").trim();
    const system = buildDailySystem({
      name,
      level: zone.level,
      challenge: zone.challenge,
      interests: s.settings.interests || [],
      gaps: weak.gaps.slice(0, 5).map((g) => g.word),
      focus: coachFocus(weak),
    });
    const rate = dailyRate(s.settings.speechRate || 0.95, zone.level);
    const module = dailyModule(topic);

    runningRef.current = true;
    repeatRef.current = null;
    setKind("daily");
    setDailyTopic(topic);
    setDailyLog([]);
    setDailyStart(Date.now());
    setDailyText(false);
    setLiveGoals([]);
    setLive(true);
    setPhase("thinking");
    setAiLine("");
    setPartial("");

    const history = [{ role: "user", text: dailyOpening(topic, name) }];
    const aiTurns = [];
    const utterances = [];
    let silentStreak = 0;
    const tick = setInterval(() => setDailyTick((x) => x + 1), 1000);

    try {
      for (let turn = 0; turn < DAILY_MAX_TURNS && runningRef.current; turn++) {
        setTurnInfo({ n: turn + 1, max: 0 });
        setPhase("thinking");
        const controller = new AbortController();
        abortRef.current = controller;
        let reply;
        try {
          reply = await callGemini({ apiKey: s.settings.apiKey, model: s.settings.model, system, contents: history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })), signal: controller.signal });
        } finally {
          if (abortRef.current === controller) abortRef.current = null;
        }
        if (!runningRef.current) break;
        aiTurns.push(reply);
        history.push({ role: "model", text: reply });
        setDailyLog((l) => [...l, { who: "emma", text: reply }]);

        let spoken = await captureAnswer(reply, { rate, silenceMs: Math.max(2200, s.settings.silenceMs || 0), maxMs: 60000 });
        // « Répète » ou « Plus lentement » : on relit la même réplique, sans compter de silence.
        while (repeatRef.current && runningRef.current) {
          const slow = repeatRef.current === "slow";
          repeatRef.current = null;
          spoken = await captureAnswer(reply, { rate: slow ? Math.max(0.7, rate - 0.2) : rate, silenceMs: Math.max(2200, s.settings.silenceMs || 0), maxMs: 60000 });
        }
        if (spoken) {
          utterances.push(spoken);
          history.push({ role: "user", text: spoken.transcript });
          setDailyLog((l) => [...l, { who: "you", text: spoken.transcript }]);
          silentStreak = 0;
        } else if (runningRef.current) {
          history.push({ role: "user", text: "(he did not answer: rephrase your question more simply)" });
          silentStreak += 1;
          if (silentStreak >= 3) {
            setErrMsg("Pas de réponse trois fois de suite : la conversation s'arrête ici.");
            break;
          }
        }
      }
    } catch (e) {
      if (runningRef.current) setErrMsg(e.message || "Conversation interrompue.");
    }
    clearInterval(tick);
    runningRef.current = false;
    cancelSpeech();
    await finishSession({ utterances, aiTurns, module, targets: [], vocab: [], mode: "daily" });
  }

  function askRepeat(slow) {
    repeatRef.current = slow ? "slow" : "same";
    cancelSpeech();
    if (listenerRef.current) listenerRef.current.stop();
  }

  async function finishSession({ utterances, aiTurns, module, targets, vocab, translation = false, mode = null, retryOf = null }) {
    const s = stateRef.current;
    if (utterances.length > 0) {
      setPhase("analyzing");
      setLive(true);
      const sessionId = retryOf ? retryOf.sessionId : String(Date.now());
      const addSpoken = retryOf ? 0 : null;
      const { spokenMs, wordCount, avgLatencyMs } = summarize(utterances);
      try {
        const analysis = await callGemini({
          apiKey: s.settings.apiKey,
          model: s.settings.model,
          system: buildAnalysisSystem({ module, level: s.profile.level, targets, vocab, translation }),
          jsonSchema: ANALYSIS_SCHEMA,
          contents: [{ role: "user", parts: [{ text: buildDialogueScript(utterances, aiTurns) }] }],
        });
        const skills = wordCount >= 50 ? normalizeSkills(analysis.skills, avgLatencyMs) : null;
        const metrics = computeSpeechMetrics(utterances);
        const structure = analysis.structure || { verdictFr: "", keys: [], examples: [] };
        const structureKeys = (structure.keys || []).filter((k) => STRUCTURE_PATTERNS[k]).slice(0, 3);
        const gaps = (analysis.lexicalGaps || []).filter((g) => g && g.better && g.meaningFr).slice(0, 5);
        const prevSessions = s.sessions.filter((x) => !x.analysisFailed && x.metrics).slice(-3);
        const prevMetrics = Object.fromEntries(METRIC_DEFS.map((d) => [d.key, averageMetric(prevSessions, d.key)]));
        persist((prev) => {
          const updatedErrors = reconcileLiveVerification(prev.errors, analysis.errors || [], analysis.verifiedTargetIds || [], utterances, today);
          let updatedVocab = reconcileVocabCards(prev.profile.vocabCards || [], analysis.newWords || [], analysis.verifiedVocabIds || [], utterances, today);
          gaps.forEach((g) => {
            const id = wordCardId(g.better);
            const found = updatedVocab.find((c) => c.id === id || normText(c.word) === normText(g.better));
            if (found) {
              updatedVocab = updatedVocab.map((c) => (c === found ? { ...c, gap: true, recurrenceCount: (c.recurrenceCount || 0) + 1, status: c.status === "extinct" ? "active" : c.status, nextReview: today } : c));
            } else {
              updatedVocab = [
                ...updatedVocab,
                { ...buildWordCard({ word: g.better, meaningFr: g.meaningFr, exampleEn: g.exampleEn, cueFr: g.cueFr || g.meaningFr, domain: "professional" }, today), context: `Tu as dit : ${g.said}`, gap: true },
              ];
            }
          });
          updatedVocab = updatedVocab.slice(-300);
          const updatedSessions = [
            ...prev.sessions.filter((x) => !(retryOf && x.id === retryOf.sessionId)),
            {
              id: sessionId,
              date: new Date().toISOString(),
              mode: mode || (translation ? "story" : theme.id),
              objectiveId: module.id,
              objectiveAchieved: Boolean(analysis.objectiveAchieved),
              spokenMs,
              wordCount,
              avgLatencyMs,
              errorCount: (analysis.errors || []).length,
              pillars: analysis.pillars || null,
              analysisFailed: false,
              metrics,
              structureKeys,
              gapWords: gaps.map((g) => g.better),
              priorities: (analysis.priorities || []).slice(0, 3).map((x) => x.titleFr),
              strengths: (analysis.strengths || []).filter((x) => typeof x === "string").slice(0, 3),
            },
          ].slice(-150);
          let profile = updateLevelEvidence(prev.profile, analysis.level, sessionId, wordCount, updatedErrors, updatedSessions, analysis.pillars, today);
          const lvl = normalizeLevel(analysis.level);
          if (skills && lvl) profile = recordSkillSnapshot(profile, { date: today, kind: "session", level: lvl, skills });
          return {
            ...prev,
            profile: (() => {
              let pr = markDay(markActivity(
                {
                  ...profile,
                  totalSpokenMs: (prev.profile.totalSpokenMs || 0) + (addSpoken === 0 ? 0 : spokenMs),
                  strengths: [...new Set([...(prev.profile.strengths || []), ...(analysis.strengths || [])])].slice(-12),
                  vocabCards: updatedVocab,
                },
                today
              ), translation ? "story" : "speak", today);
              // Niveau continu : la séance rapproche l'estimation orale du niveau observé, et informe un peu grammaire et vocabulaire.
              const lvl = normalizeLevel(analysis.level);
              if (wordCount >= 30 && lvl) {
                const w = Math.min(1, wordCount / 150) * (translation ? 0.6 : 1);
                const label = `${translation ? "Traduction orale" : "Séance orale"} : niveau observé ${lvl}`;
                pr = applyObservation(pr, "speaking", oralTheta(skills, lvl), w, label, today);
                if (skills && skills.grammar) pr = applyObservation(pr, "grammar", abLevelIdx(skills.grammar), w * 0.35, label, today);
                if (skills && skills.vocabulary) pr = applyObservation(pr, "vocabulary", abLevelIdx(skills.vocabulary), w * 0.35, label, today);
              }
              return pr;
            })(),
            sessions: updatedSessions,
            errors: updatedErrors,
            pendingAnalysis: retryOf ? null : prev.pendingAnalysis || null,
          };
        });
        setDebrief({ kind: "session", analysis, spokenMs, wordCount, avgLatencyMs, metrics, prevMetrics, structure, structureKeys, gaps, translation, mode: mode || null, turns: utterances.length });
      } catch (e) {
        const pending = {
          sessionId,
          date: retryOf ? retryOf.date : new Date().toISOString(),
          utterances: utterances.map((u) => ({ transcript: u.transcript, latencyMs: u.latencyMs ?? null, durationMs: u.durationMs || 0 })),
          aiTurns,
          module,
          targets,
          vocab,
          translation,
          mode: mode || theme.id,
        };
        persist((prev) => ({
          ...prev,
          profile: retryOf ? prev.profile : markActivity({ ...prev.profile, totalSpokenMs: (prev.profile.totalSpokenMs || 0) + spokenMs }, today),
          sessions: retryOf
            ? prev.sessions
            : [
                ...prev.sessions,
                { id: sessionId, date: pending.date, mode: pending.mode, objectiveId: module.id, objectiveAchieved: false, spokenMs, wordCount, avgLatencyMs, errorCount: 0, pillars: null, analysisFailed: true },
              ].slice(-150),
          pendingAnalysis: pending,
        }));
        setErrMsg(`Ta séance est conservée, mais l'analyse a échoué : ${e.message || e} Tu peux la relancer depuis l'accueil.`);
      }
    }
    setPhase("idle");
    setLive(false);
  }

  /* --------------- Bilan : partie orale (cinq tâches) --------------- */
  async function startSpeakingTest() {
    if (useRecorder) unlockAudio();
    setErrMsg("");
    setDebrief(null);
    if (!requireKey()) return;
    const s = stateRef.current;
    runningRef.current = true;
    setKind("test");
    setView("home");
    setLive(true);
    setAiLine("");
    setPartial("");
    const utterances = [];
    try {
      for (let i = 0; i < SPEAKING_TASKS.length && runningRef.current; i++) {
        setTurnInfo({ n: i + 1, max: SPEAKING_TASKS.length });
        const spoken = await captureAnswer(SPEAKING_TASKS[i].prompt, { silenceMs: Math.max(3000, s.settings.silenceMs), maxMs: 70000, noSpeechMs: 15000 });
        if (spoken) utterances.push({ ...spoken, taskIndex: i });
      }
    } catch (e) {
      if (runningRef.current) setErrMsg(e.message || "Partie orale interrompue.");
    }
    runningRef.current = false;
    cancelSpeech();

    const { spokenMs, wordCount, avgLatencyMs } = summarize(utterances);
    if (wordCount < 80) {
      setErrMsg("L'oral est trop court pour être mesuré : il faut au moins 80 mots au total. Recommence quand tu veux, en parlant un peu plus longtemps sur chaque tâche.");
      setPhase("idle");
      setLive(false);
      setView("diag");
      return;
    }
    setPhase("analyzing");
    try {
      const script = utterances.map((u) => `Task ${u.taskIndex + 1}: ${SPEAKING_TASKS[u.taskIndex].prompt}\nLearner: ${u.transcript}`).join("\n\n");
      const analysis = await callGemini({
        apiKey: s.settings.apiKey,
        model: s.settings.model,
        system: buildAnalysisSystem({ module: null, level: s.profile.level, targets: [], vocab: [], placement: true }),
        jsonSchema: ANALYSIS_SCHEMA,
        contents: [{ role: "user", parts: [{ text: script }] }],
      });
      const skills = normalizeSkills(analysis.skills, avgLatencyMs);
      const lvl = normalizeLevel(analysis.level);
      if (!skills || !lvl) throw new Error("L'analyse n'a pas renvoyé de compétences exploitables. Recommence la partie orale.");
      const summary = { level: lvl, skills, wordCount, avgLatencyMs };
      const preview = finalizeDiagnostic(saveSection(stateRef.current.profile, "speaking", summary, today), today);
      persist((prev) => {
        const updatedErrors = reconcileLiveVerification(prev.errors, analysis.errors || [], [], utterances, today);
        const updatedVocab = reconcileVocabCards(prev.profile.vocabCards || [], analysis.newWords || [], [], utterances, today);
        let profile = saveSection(prev.profile, "speaking", summary, today);
        profile = { ...profile, totalSpokenMs: (prev.profile.totalSpokenMs || 0) + spokenMs, vocabCards: updatedVocab };
        profile = applyMeasure(profile, "speaking", oralTheta(skills, lvl), `Bilan, oral : ${lvl}`, today);
        profile = markActivity(profile, today);
        const fin = finalizeDiagnostic(profile, today);
        return { ...prev, profile: fin.profile, errors: updatedErrors };
      });
      setDiagStart(preview.result ? "result" : "hub");
    } catch (e) {
      setErrMsg(e.message || "L'analyse de la partie orale a échoué.");
    }
    setPhase("idle");
    setLive(false);
    setView("diag");
  }

  function stopSession() {
    runningRef.current = false;
    if (abortRef.current) abortRef.current.abort();
    cancelSpeech();
    if (listenerRef.current) listenerRef.current.stop();
    if (typedResolverRef.current) typedResolverRef.current({ transcript: typed.trim() });
    if (nextResolverRef.current) nextResolverRef.current();
  }

  const hideText = state.settings.hideAiText && speechOutput;
  const showAiText = !hideText || revealLine || kind === "story" || kind === "drills";
  const goal = state.settings.dailyGoalMin || 15;
  const ring = Math.min(1, todayMin / goal);
  const g = greeting(state.settings.userName);
  const remaining = Math.max(0, goal - todayMin);

  /* ------------------------------ Rendu ---------------------------- */
  if (live && kind === "daily" && phase !== "analyzing") {
    const secs = Math.max(0, Math.round((Date.now() - dailyStart) / 1000));
    const exchanges = dailyLog.filter((x) => x.who === "you").length;
    const canRepeat = Boolean(aiLine) && (phase === "speaking" || phase === "listening");
    return (
      <div className="ag-daily">
        {errMsg ? <div className="ag-alert">{errMsg}</div> : null}
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <span className="ag-kicker">Dialogue du jour · {dailyTopic ? dailyTopic.label : ""}</span>
          <span className="ag-note">
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")} · {exchanges} échange{exchanges > 1 ? "s" : ""}
          </span>
        </div>
        <div className="ag-daily-stage">
          <div className={`ag-daily-orb ${phase}`} aria-hidden="true">
            <i />
          </div>
          <div className="ag-title" style={{ textAlign: "center", marginTop: 18 }}>
            {phase === "speaking" ? (
              <>
                Emma <em>te parle.</em>
              </>
            ) : phase === "listening" ? (
              <>
                À toi, <em>parle librement.</em>
              </>
            ) : (
              <>
                Emma <em>réfléchit...</em>
              </>
            )}
          </div>
          <p className="ag-sub" style={{ textAlign: "center" }}>
            {phase === "listening" ? (partial ? "Je t'entends..." : "Prends ton temps, puis termine ta phrase.") : "Écoute sans lire : c'est une vraie conversation."}
          </p>
          <Waves on={phase === "listening" && inputMode === "voice"} />
        </div>

        {dailyText ? (
          <div className="ag-card ag-daily-log">
            {dailyLog.slice(-6).map((x, k) => (
              <p key={k} className={x.who}>
                <span>{x.who === "emma" ? "Emma" : "Toi"}</span>
                {x.text}
              </p>
            ))}
            {phase === "listening" && partial ? (
              <p className="you live">
                <span>Toi</span>
                {partial}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="ag-actions" style={{ marginTop: 16 }}>
          {phase === "listening" && inputMode === "voice" ? (
            <button className="ag-btn" onClick={() => listenerRef.current && listenerRef.current.stop()}>
              J'ai fini de parler
            </button>
          ) : phase === "listening" ? (
            <button className="ag-btn" disabled={!typed.trim()} onClick={submitTyped}>
              Envoyer
            </button>
          ) : (
            <button className="ag-btn ghost" disabled>
              {phase === "speaking" ? "Emma parle" : "Un instant"}
            </button>
          )}
          <button className="ag-round" onClick={stopSession} aria-label="Terminer la conversation">
            <i />
          </button>
        </div>
        {phase === "listening" && inputMode !== "voice" ? (
          <textarea className="ag-input" style={{ marginTop: 10 }} value={typed} placeholder="Écris ta réponse en anglais..." onChange={(e) => setTyped(e.target.value)} aria-label="Ta réponse" />
        ) : null}
        <div className="ag-chipsel" style={{ justifyContent: "center", marginTop: 14 }}>
          <button className="ag-chip" disabled={!canRepeat} onClick={() => askRepeat(false)}>
            Répète
          </button>
          <button className="ag-chip" disabled={!canRepeat} onClick={() => askRepeat(true)}>
            Plus lentement
          </button>
          <button className="ag-chip" data-on={dailyText ? "1" : "0"} onClick={() => setDailyText((v) => !v)}>
            {dailyText ? "Masquer le texte" : "Afficher le texte"}
          </button>
        </div>
        <p className="ag-note" style={{ textAlign: "center", marginTop: 14 }}>
          Emma ne te corrige pas pendant l'échange. Touche le carré pour terminer : ton bilan arrive juste après.
        </p>
      </div>
    );
  }

  if (live) {
    const isTest = kind === "test";
    const analyzing = phase === "analyzing";
    return (
      <div>
        {errMsg ? <div className="ag-alert">{errMsg}</div> : null}
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={stopSession} disabled={analyzing}>
            {isTest ? "Arrêter la partie orale" : "Terminer"}
          </button>
          <span className="ag-kicker">
            {isTest ? "Bilan : oral" : kind === "story" ? "Histoire à traduire" : kind === "drills" ? "Atelier sur mesure" : liveTitle || theme.label}
            {turnInfo.max > 0 && !analyzing ? ` · ${turnInfo.n} / ${turnInfo.max}` : ""}
          </span>
        </div>
        <div className="ag-dots" aria-hidden="true">
          {Array.from({ length: turnInfo.max || 10 }, (_, i) => (
            <i key={i} className={i < turnInfo.n ? "on" : ""} />
          ))}
        </div>

        {analyzing ? (
          <div className="ag-center" style={{ marginTop: 60 }}>
            <div className="ag-orbwrap">
              <Orb small label="" ariaLabel="Analyse en cours" />
            </div>
            <div className="ag-title">Je regarde <em>ce que tu as dit.</em></div>
            <p className="ag-sub">Vérification des structures, du lexique et de ton niveau.</p>
          </div>
        ) : (
          <>
            <div style={{ marginTop: 26 }}>
              <div className="ag-kicker">{isTest ? SPEAKING_TASKS[Math.max(0, turnInfo.n - 1)].title : kind === "story" || kind === "drills" ? "Dis-le en anglais" : "Le coach"}</div>
              <p className="ag-coach">
                {phase === "thinking" ? "..." : showAiText ? aiLine : "Question masquée : écoute et réponds."}
              </p>
              {hideText && aiLine && phase !== "thinking" ? (
                <button className="ag-chip" style={{ marginTop: 10 }} onClick={() => setRevealLine((v) => !v)}>
                  {revealLine ? "Masquer la question" : "Afficher la question"}
                </button>
              ) : null}
            </div>

            {liveGoals.length && kind === "session" ? (
              <div className="ag-goals">
                <div className="ag-kicker">Tes objectifs</div>
                {liveGoals.map((g, k) => (
                  <p key={k}>
                    <span>{k + 1}</span>
                    {g}
                  </p>
                ))}
              </div>
            ) : null}

            <Waves on={phase === "listening" && inputMode === "voice"} />

            {phase === "reveal" && reveal ? (
              <div className="ag-card ag-transcript">
                <span className="ag-kicker gold">Version naturelle</span>
                <p className="ag-you" style={{ marginTop: 8 }}>{reveal.en}</p>
                <p className="ag-note" style={{ marginTop: 10 }}>
                  {reveal.said ? `Tu as dit : ${reveal.said}` : "Tu n'as rien dit sur cette phrase."}
                </p>
              </div>
            ) : (
            <div className="ag-card ag-transcript">
              <div className="ag-row between" style={{ marginBottom: 8 }}>
                <span className="ag-kicker gold">{phase === "speaking" ? "Écoute" : phase === "thinking" ? "Un instant" : "Tu parles"}</span>
                <span className="ag-note">{latency != null ? `départ en ${(latency / 1000).toFixed(1).replace(".", ",")} s` : ""}</span>
              </div>
              {inputMode === "voice" ? (
                <p className="ag-you">
                  {partial}
                  {phase === "listening" ? <span className="ag-caret" /> : null}
                </p>
              ) : phase === "listening" ? (
                <>
                  <textarea className="ag-input" value={typed} placeholder="Écris ta réponse en anglais..." onChange={(e) => setTyped(e.target.value)} aria-label="Ta réponse" />
                  <div className="ag-row" style={{ marginTop: 10 }}>
                    <button className="ag-btn sm" disabled={!typed.trim()} onClick={submitTyped}>
                      Envoyer
                    </button>
                  </div>
                </>
              ) : null}
            </div>
            )}

            <div className="ag-actions">
              {phase === "reveal" ? (
                <button className="ag-btn" onClick={() => { cancelSpeech(); if (nextResolverRef.current) nextResolverRef.current(); }}>
                  Phrase suivante
                </button>
              ) : phase === "listening" && inputMode === "voice" ? (
                <button className="ag-btn" onClick={() => listenerRef.current && listenerRef.current.stop()}>
                  J'ai fini de parler
                </button>
              ) : (
                <button className="ag-btn ghost" disabled>
                  {phase === "speaking" ? "Le coach parle" : "Un instant"}
                </button>
              )}
              <button className="ag-round" onClick={stopSession} aria-label="Terminer la session">
                <i />
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (debrief && debrief.kind === "session" && debrief.mode === "daily") {
    const a = debrief.analysis;
    const errors = (a.errors || []).slice(0, 5);
    const st = debrief.structure || { examples: [] };
    const bv = a.betterVersion && a.betterVersion.better ? a.betterVersion : null;
    const strengths = (a.strengths || []).filter(Boolean);
    const abD = state.profile.ability;
    const sp = abD ? describeTheta(abD.domains.speaking.theta) : null;
    return (
      <div className="ag-debrief">
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <span className="ag-kicker">Bilan de notre conversation</span>
          <span className="ag-note">
            {debrief.spokenMs > 0 ? `${fmtSpoken(debrief.spokenMs)} de parole · ` : ""}{debrief.wordCount} mots · {debrief.turns} échange{debrief.turns > 1 ? "s" : ""}
          </span>
        </div>
        <h1 className="ag-title" style={{ marginTop: 10 }}>
          Merci pour <em>ce moment.</em>
        </h1>
        {a.summaryFr ? <p className="ag-sub">{a.summaryFr}</p> : null}
        {sp ? (
          <div className="ag-levelline">
            <span>Ton oral</span>
            <b>{sp.level}</b>
            <div className="ag-bar gold" style={{ flex: 1 }}>
              <i style={{ width: `${sp.pct}%` }} />
            </div>
            <span>
              {sp.pct} % vers {sp.next}
            </span>
          </div>
        ) : null}

        <section className="ag-sec">
          <h2>Ce que tu fais bien</h2>
          {strengths.length ? (
            strengths.map((x, k) => (
              <p className="ag-line up" key={k}>
                {x}
              </p>
            ))
          ) : (
            <p className="ag-line">Tu as tenu la conversation en anglais du début à la fin : c'est la base de tout le reste.</p>
          )}
        </section>

        {errors.length || (st.examples || []).length ? (
          <section className="ag-sec">
            <h2>À corriger</h2>
            {errors.map((e, k) => (
              <div className="ag-pair" key={`e${k}`}>
                <div className="was">{e.faultyText}</div>
                <div className="now">{e.correctText}</div>
                {e.note ? <p className="ag-note" style={{ margin: "4px 0 0" }}>{e.note}</p> : null}
              </div>
            ))}
            {(st.examples || []).slice(0, 2).map((ex, k) => (
              <div className="ag-pair" key={`s${k}`}>
                <div className="tag">{(STRUCTURE_PATTERNS[ex.key] || {}).label || "Structure"}</div>
                <div className="was">{ex.said}</div>
                <div className="now">{ex.better}</div>
              </div>
            ))}
          </section>
        ) : null}

        {debrief.gaps && debrief.gaps.length ? (
          <section className="ag-sec">
            <h2>Les mots qui t'ont manqué</h2>
            {debrief.gaps.map((g, k) => (
              <div className="ag-gap" key={k}>
                <div className="said">{g.said}</div>
                <div className="word">
                  <b>{g.better}</b> <span>{g.meaningFr}</span>
                </div>
                <div className="ex">{g.exampleEn}</div>
              </div>
            ))}
            <p className="ag-note">Ajoutés à tes révisions.</p>
          </section>
        ) : null}

        {bv ? (
          <section className="ag-sec">
            <h2>Une de tes phrases, en mieux</h2>
            <div className="ag-pair">
              <div className="tag">Tu as dit</div>
              <div className="was plain">{bv.said}</div>
              <div className="tag" style={{ marginTop: 10 }}>Version naturelle</div>
              <div className="now big">{bv.better}</div>
            </div>
            <Shadow target={bv.better} settings={state.settings} onPronunciation={savePronunciation} />
          </section>
        ) : null}

        {(a.priorities || []).length ? (
          <section className="ag-sec">
            <h2>Pour la prochaine conversation</h2>
            {a.priorities.slice(0, 2).map((p, k) => (
              <div className="ag-pri" key={k}>
                <span className="n">{k + 1}</span>
                <div>
                  <b>{p.titleFr}</b>
                  <p className="how">{p.howFr}</p>
                </div>
              </div>
            ))}
          </section>
        ) : null}

        <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch", marginTop: 22 }}>
          <button className="ag-btn" onClick={() => { setDebrief(null); setView("daily"); }}>
            Nouvelle conversation
          </button>
          <button className="ag-btn ghost" onClick={() => setDebrief(null)}>
            Retour à l'accueil
          </button>
        </div>
      </div>
    );
  }

  if (debrief && debrief.kind === "session") {
    const a = debrief.analysis;
    const errors = a.errors || [];
    const pri = (a.priorities || []).slice(0, 3);
    const st = debrief.structure || { verdictFr: "", examples: [] };
    const bv = a.betterVersion && a.betterVersion.better ? a.betterVersion : null;
    const weakNext = buildWeaknessProfile({ sessions: state.sessions, errors: state.errors, vocabCards: state.profile.vocabCards || [], pronunciation: state.profile.pronunciation || [] });
    const m = debrief.metrics;
    return (
      <div className="ag-debrief">
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <span className="ag-kicker">Analyse de ta prise de parole</span>
          <span className="ag-note">
            {debrief.wordCount} mots · {fmtSpoken(debrief.spokenMs)} · niveau indicatif {a.level}
          </span>
        </div>
        <h1 className="ag-title" style={{ marginTop: 10 }}>
          {debrief.translation ? "Traduction" : "Objectif"} <em>{a.objectiveAchieved ? "atteint." : "pas encore atteint."}</em>
        </h1>
        <p className="ag-sub">{a.objectiveFeedbackFr}</p>
        {(() => {
          const abD = state.profile.ability;
          if (!abD) return null;
          const sp = describeTheta(abD.domains.speaking.theta);
          const lastLog = [...abD.log].reverse().find((e) => e.domain === "speaking" && e.date === today);
          return (
            <div className="ag-levelline">
              <span>Ton oral</span>
              <b>{sp.level}</b>
              <div className="ag-bar gold" style={{ flex: 1 }}>
                <i style={{ width: `${sp.pct}%` }} />
              </div>
              <span className={lastLog && lastLog.delta > 0 ? "up" : lastLog && lastLog.delta < 0 ? "down" : ""}>
                {sp.pct} % vers {sp.next}
                {lastLog ? ` (${lastLog.delta > 0 ? "+" : ""}${String(lastLog.delta).replace(".", ",")})` : ""}
              </span>
            </div>
          );
        })()}

        {pri.length ? (
          <section className="ag-sec">
            <h2>Tes trois priorités</h2>
            {pri.map((p, k) => (
              <div className="ag-pri" key={k}>
                <span className="n">{k + 1}</span>
                <div>
                  <b>{p.titleFr}</b>
                  <p>{p.whyFr}</p>
                  <p className="how">{p.howFr}</p>
                </div>
              </div>
            ))}
          </section>
        ) : null}

        <section className="ag-sec">
          <h2>Ta façon de construire</h2>
          <p className="ag-p" style={{ marginTop: 0 }}>{st.verdictFr || "Rien de marquant sur la structure cette fois."}</p>
          {(st.examples || []).slice(0, 3).map((ex, k) => (
            <div className="ag-pair" key={k}>
              <div className="tag">{(STRUCTURE_PATTERNS[ex.key] || {}).label || ex.key}</div>
              <div className="was">{ex.said}</div>
              <div className="now">{ex.better}</div>
            </div>
          ))}
        </section>

        {debrief.gaps && debrief.gaps.length ? (
          <section className="ag-sec">
            <h2>Les mots qui t'ont manqué</h2>
            {debrief.gaps.map((g, k) => (
              <div className="ag-gap" key={k}>
                <div className="said">{g.said}</div>
                <div className="word">
                  <b>{g.better}</b> <span>{g.meaningFr}</span>
                </div>
                <div className="ex">{g.exampleEn}</div>
              </div>
            ))}
            <p className="ag-note">Ajoutés à tes révisions : ils reviendront jusqu'à ce que tu les emploies naturellement.</p>
          </section>
        ) : null}

        {errors.length ? (
          <section className="ag-sec">
            <h2>Erreurs de langue</h2>
            {errors.map((e, k) => (
              <div className="ag-pair" key={k}>
                <div className="tag">{CATEGORIES[e.category] || e.category}</div>
                <div className="was">{e.faultyText}</div>
                <div className="now">{e.correctText}</div>
                {e.note ? <p className="ag-note" style={{ margin: "4px 0 0" }}>{e.note}</p> : null}
              </div>
            ))}
          </section>
        ) : null}

        {bv ? (
          <section className="ag-sec">
            <h2>Ta réponse, en mieux</h2>
            <div className="ag-pair">
              <div className="tag">Tu as dit</div>
              <div className="was plain">{bv.said}</div>
              <div className="tag" style={{ marginTop: 10 }}>Version naturelle</div>
              <div className="now big">{bv.better}</div>
              <p className="ag-note" style={{ margin: "6px 0 0" }}>{bv.whyFr}</p>
            </div>
            <Shadow target={bv.better} settings={state.settings} onPronunciation={savePronunciation} />
          </section>
        ) : null}

        {m ? (
          <section className="ag-sec">
            <h2>Mesures de la séance</h2>
            <div className="ag-metrics">
              {METRIC_DEFS.map((d) => {
                const v = m[d.key];
                const pv = debrief.prevMetrics ? debrief.prevMetrics[d.key] : null;
                const stt = metricStatus(d, v);
                const delta = v != null && pv != null ? Math.round((v - pv) * 10) / 10 : null;
                const good = delta == null ? null : d.higher ? delta > 0 : delta < 0;
                return (
                  <div className="ag-metric" key={d.key} data-s={stt}>
                    <span className="dot" />
                    <span className="lb">
                      {d.label}
                      <i>repère {d.higher ? "≥" : "≤"} {d.target}</i>
                    </span>
                    <b>{v == null ? "n.d." : v}</b>
                    <span className={`dl${good == null ? "" : good ? " up" : " down"}`}>{delta == null || delta === 0 ? "" : `${delta > 0 ? "+" : ""}${delta}`}</span>
                  </div>
                );
              })}
            </div>
            {m.linkersUsed && m.linkersUsed.length ? <p className="ag-note">Connecteurs employés : {m.linkersUsed.join(", ")}.</p> : <p className="ag-note">Aucun connecteur logique repéré.</p>}
            {m.frenchLeaks && m.frenchLeaks.length ? <p className="ag-note">Mots français entendus : {m.frenchLeaks.join(", ")}.</p> : null}
          </section>
        ) : null}

        <section className="ag-sec">
          <h2>La suite</h2>
          {weakNext.top.length ? (
            <p className="ag-p" style={{ marginTop: 0 }}>
              Ta prochaine séance insistera sur : {weakNext.top.map((w) => w.title.toLowerCase()).join(", ")}.
            </p>
          ) : null}
          <div className="ag-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
            {weakNext.top.length ? (
              <button className="ag-btn" onClick={() => { setDebrief(null); startStory("drills"); }}>
                Atelier sur mesure : 6 phrases sur tes faiblesses
              </button>
            ) : null}
            <button className="ag-btn ghost" onClick={() => goTab("review")}>
              Réviser mes cartes
            </button>
            <button className="ag-btn ghost" onClick={() => setDebrief(null)}>
              Retour à l'accueil
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (view === "prep" && prep) {
    const weakP = buildWeaknessProfile({ sessions: state.sessions, errors: state.errors, vocabCards: state.profile.vocabCards || [], pronunciation: state.profile.pronunciation || [] });
    const frames = prepFrames(weakP);
    const words = weakP.gaps.slice(0, 4).map((g) => g.word);
    const go = () => {
      const fn = prep.start;
      setView("home");
      setPrep(null);
      fn();
    };
    return (
      <div>
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={() => { setPrep(null); setView("home"); }}>
            Retour
          </button>
          <span className="ag-kicker">Préparation · {prepLeft} s</span>
        </div>
        <div className="ag-kicker gold" style={{ marginTop: 18 }}>{prep.kicker}</div>
        <h1 className="ag-title" style={{ marginTop: 6 }}>{prep.title}</h1>
        <p className="ag-sub">Une minute pour organiser tes idées : la recherche montre qu'une courte préparation rend la parole plus fluide et plus juste. Pense aux idées, pas aux phrases complètes.</p>
        <div className="ag-goals">
          <div className="ag-kicker">Tes objectifs</div>
          {prep.objectives.map((o, k) => (
            <p key={k}>
              <span>{k + 1}</span>
              {o}
            </p>
          ))}
        </div>
        <div className="ag-card ag-frames" style={{ marginTop: 12 }}>
          <div className="ag-kicker">Formules à placer</div>
          {frames.map((f) => (
            <p key={f}>{f}</p>
          ))}
          {words.length ? (
            <>
              <div className="ag-kicker" style={{ marginTop: 12 }}>Mots qui t'ont manqué, à réemployer</div>
              <div className="ag-chipsel">
                {words.map((w) => (
                  <span className="ag-chip" key={w}>{w}</span>
                ))}
              </div>
            </>
          ) : null}
        </div>
        <button className="ag-btn" style={{ width: "100%", marginTop: 14 }} onClick={go}>
          {prepLeft > 0 ? "Je suis prêt" : "C'est l'heure : commencer"}
        </button>
      </div>
    );
  }

  if (view === "daily") {
    return (
      <div>
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={() => setView("home")}>
            Retour
          </button>
          <span className="ag-kicker">Dialogue du jour</span>
        </div>
        <h1 className="ag-title" style={{ marginTop: 16 }}>
          On parle <em>de quoi ?</em>
        </h1>
        <p className="ag-sub">Une vraie conversation à la voix avec Emma, à ton niveau. Tu peux changer de sujet quand tu veux : elle suit. Pas de correction pendant l'échange, ton bilan arrive à la fin.</p>
        <div className="ag-topics">
          {DAILY_TOPICS.map((t) => (
            <button key={t.id} className={`ag-topic${t.id === "day" ? " first" : ""}`} onClick={() => startDaily(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="ag-note" style={{ marginTop: 14 }}>Conseil : 8 à 10 minutes par jour. Parle librement, même avec des fautes : c'est le volume de parole qui fait progresser.</p>
      </div>
    );
  }

  if (view === "sound") {
    return <SoundCheck state={state} persist={persist} today={today} onClose={() => setView("home")} />;
  }

  if (view === "check") {
    return <WeeklyCheck state={state} persist={persist} today={today} onClose={() => setView("home")} />;
  }

  if (view === "fluency") {
    return (
      <FluencyDrill
        state={state}
        onClose={() => setView("home")}
        onDone={(rounds, topic) =>
          persist((prev) => ({
            ...prev,
            profile: markDay(
              {
                ...markActivity(prev.profile, today),
                totalSpokenMs: (prev.profile.totalSpokenMs || 0) + rounds.reduce((a, r) => a + r.seconds * 1000, 0),
                fluencyRuns: [...(prev.profile.fluencyRuns || []), { date: today, topic: topic ? topic.id : "", wpm: rounds.map((r) => (r.metrics ? r.metrics.wpm : null)), fillers: rounds.map((r) => (r.metrics ? r.metrics.fillersPer100 : null)) }].slice(-30),
              },
              "speak",
              today
            ),
          }))
        }
        onAnalyze={(rounds, topic) => {
          const lastR = rounds[rounds.length - 1];
          setView("home");
          finishSession({
            utterances: [{ transcript: lastR.transcript, durationMs: lastR.seconds * 1000, latencyMs: null }],
            aiTurns: [topic.en],
            module: fluencyModule(topic),
            targets: [],
            vocab: [],
            mode: "fluency",
          });
        }}
      />
    );
  }

  if (view === "roles") {
    const goals = state.settings.goals || [];
    return (
      <div>
        <div className="ag-row between" style={{ marginTop: 14 }}>
          <button className="ag-linkbtn" style={{ width: "auto", padding: 0 }} onClick={() => setView("home")}>
            Retour
          </button>
          <span className="ag-kicker">Jeux de rôle</span>
        </div>
        <h1 className="ag-title" style={{ marginTop: 16 }}>
          Une vraie situation, <em>trois objectifs.</em>
        </h1>
        <p className="ag-sub">Le coach joue son rôle sans t'aider. À la fin, tu as l'analyse complète : structure, mots manquants, erreurs.</p>
        {rankScenarios(goals).map((sc) => (
          <button key={sc.id} className="ag-unit" onClick={() => startRoleplay(sc)}>
            <div className="top">
              <span>{sc.level}</span>
              <span>{goals.includes(sc.goal) ? "pour tes objectifs" : ""}</span>
            </div>
            <div className="nm">{sc.title}</div>
            <div className="gl">{sc.objectives.join(" · ")}</div>
          </button>
        ))}
      </div>
    );
  }

  if (view === "recap") {
    return (
      <DayRecap
        state={state}
        today={today}
        onClose={() => setView("home")}
        onOpenUnit={(id) => openUnit(id, null)}
        onAction={(id) => {
          setView("home");
          if (id === "review") goTab("review");
          else if (id === "drills") startStory("drills");
          else if (id === "listen") setView("listen");
          else startSession();
        }}
      />
    );
  }

  if (view === "listen") {
    return <ListeningDaily state={state} persist={persist} today={today} onClose={() => setView("home")} />;
  }

  if (view === "diag") {
    return (
      <div>
        {errMsg ? <div className="ag-alert">{errMsg}</div> : null}
        <Diagnostic
          key={diagStart}
          state={state}
          persist={persist}
          today={today}
          startMode={diagStart}
          onClose={() => {
            setView("home");
            setDiagStart("hub");
            setErrMsg("");
          }}
          onSpeak={startSpeakingTest}
          goTab={goTab}
        />
      </div>
    );
  }

  const rigorous = Boolean(state.profile.baseline && state.profile.baseline.rigorous);
  const diagInfo = state.profile.diag || { draft: null, history: [] };
  const measured = diagInfo.history.length ? diagInfo.history[diagInfo.history.length - 1].level : null;
  const weakTopics = diagInfo.history.length ? diagInfo.history[diagInfo.history.length - 1].weakTopics || {} : {};
  const weak = buildWeaknessProfile({ sessions: state.sessions, errors: state.errors, vocabCards: state.profile.vocabCards || [], pronunciation: state.profile.pronunciation || [] });
  const path = buildPath({ courseProgress: state.profile.courseProgress, sessions: state.sessions, learning: state.profile.learning, measuredLevel: measured, weakTopics, boost: unitBoost(weak) });
  const fluencyFocus = weak.top.slice(0, 2).some((w) => w.metricKey === "wpm" || w.metricKey === "fillersPer100");
  const ab = ensureAbility(state.profile, today).ability;
  const thetas = DOMAINS.map((d) => ab.domains[d.key].theta);
  const weakest = weakestDomain(ab);
  const priority = Math.max(...thetas) - Math.min(...thetas) >= 0.3 ? weakest.key : null;
  const todayLog = ((state.profile.learning || {}).dayLog || {})[today] || {};
  const overall = describeTheta(overallTheta(ab));
  const plan = buildDailyPlan({ dueCount, path, learning: state.profile.learning, today, hasBaseline: rigorous, reason: unitReason(weak, path.current.unit.id), hasWeakness: weak.top.length > 0, fluencyFocus, checkDue: abilityCheckDue(ab, today) || Boolean(todayLog.check), priority });
  const scenarios = rankScenarios(state.settings.goals || []);
  const next = plan.next;

  function runStep(step) {
    if (!step) return;
    if (step.id === "review") goTab("review");
    else if (step.id === "learn") openUnit(path.current.unit.id, step.action);
    else if (step.id === "speak") {
      if (step.action && step.action.type === "mission") prepareMission(path.current.unit);
      else if (step.action && step.action.type === "fluency") setView("fluency");
      else setView("daily");
    } else if (step.id === "listen") setView("listen");
    else if (step.id === "drills") startStory("drills");
    else if (step.id === "check") setView("check");
    else if (step.id === "story") startStory();
  }

  async function retryAnalysis() {
    const p = stateRef.current.pendingAnalysis;
    if (!p || !requireKey()) return;
    setErrMsg("");
    await finishSession({ ...p, retryOf: p });
  }

  function startRoleplay(sc) {
    setPrep({
      kicker: "Jeu de rôle",
      title: sc.title,
      context: sc.context,
      objectives: sc.objectives,
      start: () => startSession({ module: scenarioModule(sc), theme: scenarioTheme(sc), title: sc.title, objectives: sc.objectives }),
    });
    setView("prep");
  }

  function prepareMission(unit) {
    setPrep({
      kicker: `Mission · ${unit.title}`,
      title: unit.mission.title,
      context: unit.mission.brief,
      objectives: [unit.mission.brief, unit.mission.criteria],
      start: () => startSession({ module: missionModule(unit), title: unit.mission.title, objectives: [unit.mission.brief] }),
    });
    setView("prep");
  }

  function savePronunciation(out) {
    persist((prev) => ({
      ...prev,
      profile: {
        ...markActivity(prev.profile, today),
        pronunciation: [...(prev.profile.pronunciation || []), { date: today, score: out.score, words: out.words.map((w) => w.word) }].slice(-60),
      },
    }));
  }

  return (
    <div>
      {errMsg ? <div className="ag-alert">{errMsg}</div> : null}

      <h1 className="ag-greet">
        {g.hello}
        {g.name ? (
          <>
            , <em>{g.name}.</em>
          </>
        ) : (
          "."
        )}
      </h1>
      <p className="ag-sub">
        {!rigorous
          ? "Commence par ton bilan de niveau : il fixe ton point de départ et personnalise tout le reste."
          : remaining > 0
            ? `Encore ${remaining} min pour tenir ton objectif du jour.`
            : "Objectif du jour atteint. Tout ce que tu fais en plus compte."}
      </p>

      {!state.settings.soundCheck || (state.settings.soundCheck && !(state.settings.soundCheck.speaker && state.settings.soundCheck.mic && state.settings.soundCheck.afterMic)) ? (
        <button className="ag-reco" style={{ marginTop: 14 }} onClick={() => setView("sound")}>
          <span className="k">Son et micro</span>
          <span className="t">{state.settings.soundCheck ? "Un réglage restait à faire : refais le test" : "Avant de parler : teste le son et ta voix"}</span>
          <span className="m">1 min</span>
        </button>
      ) : null}

      {state.pendingAnalysis ? (
        <div className="ag-card ag-hero">
          <div className="ag-kicker gold">Analyse en attente</div>
          <p className="ag-p" style={{ marginTop: 6 }}>
            Ta séance de {state.pendingAnalysis.utterances.reduce((a, u) => a + u.transcript.split(/\s+/).length, 0)} mots est conservée, mais son analyse n'a pas abouti.
          </p>
          <div className="ag-row">
            <button className="ag-btn" onClick={retryAnalysis}>
              Relancer l'analyse
            </button>
            <button className="ag-btn ghost" onClick={() => persist((prev) => ({ ...prev, pendingAnalysis: null }))}>
              Abandonner
            </button>
          </div>
        </div>
      ) : null}

      {!rigorous ? (
        <div className="ag-card ag-hero">
          <div className="ag-kicker gold">Étape 1</div>
          <div className="ag-title" style={{ fontSize: 28, marginTop: 6 }}>
            Mesurer ton niveau <em>pour de vrai.</em>
          </div>
          <p className="ag-note ink" style={{ marginTop: 8 }}>
            Quatre parties, 18 minutes, en une ou plusieurs fois : grammaire, vocabulaire, écoute et oral. Les questions s'adaptent à toi.
          </p>
          <div className="ag-row" style={{ marginTop: 12 }}>
            <button className="ag-btn" onClick={() => { setDiagStart("hub"); setView("diag"); }}>
              Commencer le bilan
            </button>
          </div>
        </div>
      ) : null}

      <div className="ag-card ag-plan">
        <div className="ag-row between" style={{ alignItems: "baseline" }}>
          <span className="ag-kicker">Ton plan du jour</span>
          <span className="ag-note">
            {plan.doneCount} sur {plan.total} · {plan.steps.filter((x) => !x.optional).reduce((a, x) => a + x.minutes, 0)} min
          </span>
        </div>
        <div className="ag-planlist">
          {plan.steps.map((st, i) => (
            <button key={st.id} className={`ag-planrow${st.done ? " done" : ""}${next && next.id === st.id ? " next" : ""}`} onClick={() => runStep(st)}>
              <span className="mk">{st.done ? "✓" : i + 1}</span>
              <span className="tx">
                <b>{st.title}</b>
                <i>{st.detail}</i>
                {st.priority ? <i className="prio">Priorité : {weakest.label.toLowerCase()}, ton domaine le plus faible</i> : null}
              </span>
              <span className="mn">{st.optional ? "en plus" : `${st.minutes} min`}</span>
            </button>
          ))}
        </div>
        {next && !next.optional ? (
          <button className="ag-btn" style={{ width: "100%", marginTop: 8 }} onClick={() => runStep(next)}>
            Continuer : {next.title}
          </button>
        ) : (
          <button className="ag-btn" style={{ width: "100%", marginTop: 8 }} onClick={() => setView("recap")}>
            Plan terminé : voir mon bilan du jour
          </button>
        )}
        {(next && !next.optional) && plan.doneCount > 0 ? (
          <button className="ag-linkbtn" style={{ marginTop: 6 }} onClick={() => setView("recap")}>
            Voir mon bilan du jour
          </button>
        ) : null}
      </div>

      {weak.top.length ? (
        <button className="ag-card ag-focus" onClick={() => goTab("progress")}>
          <span className="ag-kicker">Ce qui te freine le plus</span>
          <b>{weak.top[0].title}</b>
          <span className="ad">{weak.top[0].advice}</span>
          <span className="more">
            {weak.top.length > 1 ? `Puis : ${weak.top.slice(1).map((w) => w.title.toLowerCase()).join(", ")}. ` : ""}Voir l'analyse complète
          </span>
        </button>
      ) : null}

      <div className="ag-card ag-menu">
        <span className="ag-kicker">S'entraîner</span>
        <button onClick={() => setView("daily")}>
          <b>Dialogue du jour</b>
          <i>Une vraie conversation à la voix, sur tous les sujets, à ton niveau</i>
        </button>
        <button onClick={() => setView("roles")}>
          <b>Jeux de rôle</b>
          <i>Entretien, réunion, négociation : trois objectifs à atteindre</i>
        </button>
        <button onClick={() => setView("fluency")}>
          <b>Fluidité 3-2-1</b>
          <i>Le même sujet en 2 min, 1 min 30 puis 1 min, avec corrections entre les tours</i>
        </button>
        <button onClick={() => setView("listen")}>
          <b>Écoute du jour</b>
          <i>Un texte à ton niveau sur tes sujets, puis quatre questions</i>
        </button>
        {weak.top.length ? (
          <button onClick={() => startStory("drills")}>
            <b>Atelier sur mesure</b>
            <i>Six phrases à dire en anglais, construites sur tes faiblesses</i>
          </button>
        ) : null}
        <button onClick={() => startStory()}>
          <b>Histoire à traduire</b>
          <i>Le coach lit en français, tu racontes en anglais</i>
        </button>
        <button onClick={() => startSession()}>
          <b>Conversation guidée</b>
          <i>Sur le thème choisi dans les options, avec ton objectif du module</i>
        </button>
      </div>

      <div className="ag-card ag-wotd">
        <div>
          <span className="ag-kicker">Expression du jour</span>
          <div className="ag-word">{wotd.word}</div>
          <p className="ag-note" style={{ marginTop: 2 }}>{wotd.meaningFr}</p>
        </div>
        {speechOutput ? (
          <button className="ag-play" aria-label="Écouter l'expression" onClick={() => speak(wotd.exampleEn, { voiceURI: state.settings.voiceURI, rate: state.settings.speechRate })}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 1.5v9l7.5-4.5z" fill="#1c1306" />
            </svg>
          </button>
        ) : null}
      </div>

      {rigorous ? (
        <button className="ag-reco" style={{ marginTop: 4 }} onClick={() => { setDiagStart("hub"); setView("diag"); }}>
          <span className="k">Bilan</span>
          <span className="t">
            Niveau {overall.level} · {overall.pct} % vers {overall.next}
          </span>
          <span className="m">bilan</span>
        </button>
      ) : null}

      <details className="ag-card" style={{ marginTop: 12 }}>
        <summary style={{ cursor: "pointer", fontSize: 13, color: "var(--muted)" }}>Options de la session</summary>
        <div style={{ marginTop: 14 }}>
          <label className="ag-field">
            <span>Objectif</span>
            <select value={selectedModuleId} onChange={(e) => setSelectedModuleId(e.target.value)}>
              <option value="auto">Adaptatif : {activeModule.title}</option>
              {curriculum.map((m) => (
                <option key={m.id} value={m.id} disabled={!m.prereqsMet && !m.mastered}>
                  {m.level} · {m.title} {m.mastered ? "(acquis)" : !m.prereqsMet ? "(prérequis)" : `(${m.distinctContexts}/${m.requiredContexts})`}
                </option>
              ))}
            </select>
          </label>
          <div className="ag-field">
            <span>Mise en situation</span>
            <div className="ag-chips">
              {THEMES.map((t) => (
                <button key={t.id} className="ag-chip" data-on={theme.id === t.id ? "1" : "0"} onClick={() => setTheme(t)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ag-field" style={{ marginBottom: 0 }}>
            <span>Je réponds</span>
            <div className="ag-chips">
              <button className="ag-chip" data-on={inputMode === "voice" ? "1" : "0"} disabled={!speechInput} onClick={() => setInputMode("voice")}>
                À voix haute
              </button>
              <button className="ag-chip" data-on={inputMode === "text" ? "1" : "0"} onClick={() => setInputMode("text")}>
                Par écrit
              </button>
            </div>
            {!speechInput && <p className="ag-note" style={{ marginTop: 8 }}>Micro indisponible ici : autorise le micro pour ce site, ou utilise le mode écrit.</p>}
          </div>
        </div>
      </details>
    </div>
  );
}
