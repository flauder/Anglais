/* État global, normalisation, migration V2->V14 et persistance localStorage. */

import {
  CATEGORY_KEYS,
  DEFAULT_TARGET_LEVEL,
  ERROR_STATUSES,
  LEGACY_MODULE_MAP,
  SCHEMA_VERSION,
  SRS_INTERVALS
} from "../data/curriculum";
import { REFLEX_DRILLS } from "../data/content";
import { addDays, todayISO } from "./dates";
import { ensureDailyWordCard, makeRuleKey, parseCefr, sanitizeSkillSnapshot } from "./srs";

export const STORAGE_KEY = "again:v14:state";
export const LEGACY_KEYS = [
  "again:v13:state",
  "again:v12:state",
  "again:v11:state",
  "again:v10:state",
  "again:v9:state",
  "again:v8:state",
  "again:state:v2"
];

export const DEFAULT_SETTINGS = {
  apiKey: "",
  lastExportAt: "",
  model: "gemini-3.5-flash-lite",
  recognitionLang: "en-US",
  voiceURI: "",
  speechRate: 0.95,
  personaId: "partner",
  correctionMode: "deferred",
  silenceMs: 2200,
  sessionTurns: 10,
  hideAiText: false,
  dailyGoalMin: 15,
  targetLevel: DEFAULT_TARGET_LEVEL,
  theme: "auto",
  userName: "Xavier",
  /* Nouveautés V14 */
  pushToTalk: false,
  audioPronunciation: true,
  gistToken: "",
  gistId: "",
  gistAutoSync: false,
  lastCloudSyncAt: ""
};

export function createSeedErrors(today = todayISO()) {
  return REFLEX_DRILLS.map((d) => ({
    ...d,
    successfulReviews: 0,
    recurrenceCount: 0,
    nextReview: today,
    firstSeen: today,
    lastSeen: today,
    status: "active"
  }));
}

export function createInitialState(today = todayISO()) {
  const base = {
    schema_version: SCHEMA_VERSION,
    profile: {
      level: "B1",
      levelConfidence: "low",
      levelAssessments: [],
      strengths: [],
      vocabCards: [],
      totalSpokenMs: 0,
      totalActiveSec: 0,
      activeSecondsByDay: {},
      activityDates: [],
      courseProgress: {},
      listening: { attempts: 0, passed: 0, recent: [] },
      baseline: null,
      skillHistory: []
    },
    sessions: [],
    errors: createSeedErrors(today),
    settings: { ...DEFAULT_SETTINGS }
  };
  return ensureDailyWordCard(base, today);
}

const isIsoDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isPosNum = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isPosInt = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0;

export function sanitizeImportData(raw, fallback, today = todayISO()) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Ce fichier n'est pas une sauvegarde AGAIN valide.");
  }
  if (!Array.isArray(raw.sessions) || !Array.isArray(raw.errors)) {
    throw new Error("Ce fichier ne contient pas de sessions ou d'erreurs AGAIN.");
  }

  const sessions = raw.sessions
    .filter((s) => s && typeof s === "object" && typeof s.date === "string" && !Number.isNaN(Date.parse(s.date)))
    .map((s, idx) => ({
      id: typeof s.id === "string" && s.id ? s.id : `imp_${idx}_${Date.now()}`,
      date: s.date,
      mode: typeof s.mode === "string" && s.mode ? s.mode : "work",
      objectiveId:
        typeof s.objectiveId === "string" && s.objectiveId
          ? LEGACY_MODULE_MAP[s.objectiveId] || s.objectiveId
          : "mod_reflex",
      objectiveAchieved: !!s.objectiveAchieved,
      spokenMs: isPosNum(s.spokenMs) ? Math.round(s.spokenMs) : 0,
      wordCount: isPosInt(s.wordCount) ? s.wordCount : 0,
      avgLatencyMs: isPosNum(s.avgLatencyMs) ? Math.round(s.avgLatencyMs) : null,
      errorCount: isPosInt(s.errorCount) ? s.errorCount : 0,
      pillars: s.pillars && typeof s.pillars === "object" ? s.pillars : null,
      analysisFailed: !!s.analysisFailed
    }))
    .slice(-150);

  const errors = raw.errors
    .filter(
      (e) =>
        e &&
        typeof e === "object" &&
        typeof e.correctText === "string" &&
        e.correctText.trim().length > 0 &&
        typeof e.faultyText === "string"
    )
    .map((e, idx) => {
      const cat = CATEGORY_KEYS.includes(e.category) ? e.category : "sentence_structure";
      return {
        id: typeof e.id === "string" && e.id ? e.id : `imp_err_${idx}_${Date.now()}`,
        ruleKey: makeRuleKey(e.ruleKey, cat, e.correctText),
        faultyText: e.faultyText.trim(),
        correctText: e.correctText.trim(),
        reformulationChallenge:
          typeof e.reformulationChallenge === "string" ? e.reformulationChallenge.trim() : "",
        category: cat,
        note: typeof e.note === "string" ? e.note.trim() : "",
        drillCueFr:
          typeof e.drillCueFr === "string" && e.drillCueFr.trim()
            ? e.drillCueFr.trim()
            : e.correctText.trim(),
        drillTargetEn:
          typeof e.drillTargetEn === "string" && e.drillTargetEn.trim()
            ? e.drillTargetEn.trim()
            : e.correctText.trim(),
        context: typeof e.context === "string" ? e.context : "",
        successfulReviews: isPosInt(e.successfulReviews) ? e.successfulReviews : 0,
        recurrenceCount: isPosInt(e.recurrenceCount) ? e.recurrenceCount : 0,
        nextReview: isIsoDate(e.nextReview) ? e.nextReview : addDays(SRS_INTERVALS[0], today),
        firstSeen: isIsoDate(e.firstSeen) ? e.firstSeen : today,
        lastSeen: isIsoDate(e.lastSeen) ? e.lastSeen : today,
        status: ERROR_STATUSES.includes(e.status) ? e.status : "active"
      };
    });

  const p = raw.profile && typeof raw.profile === "object" ? raw.profile : {};
  const level = parseCefr(p.level) || fallback.level || "B1";
  const levelConfidence = ["low", "medium", "high"].includes(p.levelConfidence)
    ? p.levelConfidence
    : fallback.levelConfidence || "low";

  const vocabCards = Array.isArray(p.vocabCards)
    ? p.vocabCards
        .filter((v) => v && typeof v === "object" && typeof v.word === "string" && v.word.trim())
        .map((v, idx) => ({
          id: typeof v.id === "string" && v.id ? v.id : `imp_voc_${idx}_${Date.now()}`,
          word: v.word.trim(),
          meaningFr:
            typeof v.meaningFr === "string" && v.meaningFr.trim() ? v.meaningFr.trim() : v.word.trim(),
          exampleEn:
            typeof v.exampleEn === "string" && v.exampleEn.trim() ? v.exampleEn.trim() : v.word.trim(),
          drillCueFr:
            typeof v.drillCueFr === "string" && v.drillCueFr.trim()
              ? v.drillCueFr.trim()
              : typeof v.meaningFr === "string" && v.meaningFr.trim()
                ? v.meaningFr.trim()
                : v.word.trim(),
          context: typeof v.context === "string" ? v.context.trim() : "",
          domain: ["professional", "everyday", "idiomatic"].includes(v.domain)
            ? v.domain
            : "professional",
          successfulReviews: isPosInt(v.successfulReviews) ? v.successfulReviews : 0,
          nextReview: isIsoDate(v.nextReview) ? v.nextReview : addDays(SRS_INTERVALS[0], today),
          firstSeen: isIsoDate(v.firstSeen) ? v.firstSeen : today,
          lastSeen: isIsoDate(v.lastSeen) ? v.lastSeen : today,
          status: ERROR_STATUSES.includes(v.status) ? v.status : "active"
        }))
        .slice(-200)
    : [];

  const activeSecondsByDay = {};
  if (p.activeSecondsByDay && typeof p.activeSecondsByDay === "object") {
    for (const [k, v] of Object.entries(p.activeSecondsByDay)) {
      if (isIsoDate(k) && isPosNum(v)) activeSecondsByDay[k] = Math.round(v);
    }
  }

  const courseProgress = {};
  if (p.courseProgress && typeof p.courseProgress === "object") {
    for (const [k, v] of Object.entries(p.courseProgress)) {
      if (v && typeof v === "object") {
        courseProgress[k] = {
          attempts: isPosInt(v.attempts) ? v.attempts : 0,
          bestPct: isPosInt(v.bestPct) ? Math.min(100, v.bestPct) : 0,
          lastAt: isIsoDate(v.lastAt) ? v.lastAt : ""
        };
      }
    }
  }

  const rawListen = p.listening && typeof p.listening === "object" ? p.listening : {};
  const listening = {
    attempts: isPosInt(rawListen.attempts) ? rawListen.attempts : 0,
    passed: isPosInt(rawListen.passed) ? rawListen.passed : 0,
    recent: Array.isArray(rawListen.recent) ? rawListen.recent.slice(-30) : []
  };

  return {
    profile: {
      level,
      levelConfidence,
      levelAssessments: Array.isArray(p.levelAssessments)
        ? p.levelAssessments.filter((a) => a && isIsoDate(a.date) && parseCefr(a.level)).slice(-12)
        : [],
      strengths: Array.isArray(p.strengths)
        ? p.strengths.filter((s) => typeof s === "string").slice(-12)
        : [],
      vocabCards,
      totalSpokenMs: isPosNum(p.totalSpokenMs) ? Math.round(p.totalSpokenMs) : 0,
      totalActiveSec: isPosNum(p.totalActiveSec) ? Math.round(p.totalActiveSec) : 0,
      activeSecondsByDay,
      activityDates: Array.isArray(p.activityDates)
        ? Array.from(new Set(p.activityDates.filter(isIsoDate))).slice(-400)
        : [],
      courseProgress,
      listening,
      baseline: sanitizeSkillSnapshot(p.baseline),
      skillHistory: Array.isArray(p.skillHistory)
        ? p.skillHistory.map(sanitizeSkillSnapshot).filter(Boolean).slice(-60)
        : []
    },
    sessions,
    errors,
    settings: raw.settings && typeof raw.settings === "object" ? raw.settings : {}
  };
}

export function normalizeState(raw, today = todayISO()) {
  const initial = createInitialState(today);
  if (!raw || typeof raw !== "object") return initial;

  const p = raw.profile && typeof raw.profile === "object" ? raw.profile : {};
  const errors = Array.isArray(raw.errors)
    ? raw.errors.map((e) => ({
        ...e,
        ruleKey: makeRuleKey(e.ruleKey, e.category, e.correctText),
        drillCueFr: e.drillCueFr || e.correctText,
        drillTargetEn: e.drillTargetEn || e.correctText,
        reformulationChallenge: e.reformulationChallenge || "",
        recurrenceCount: e.recurrenceCount || 0,
        successfulReviews: e.successfulReviews || 0,
        nextReview: e.nextReview || today,
        status: ERROR_STATUSES.includes(e.status) ? e.status : "active"
      }))
    : initial.errors;

  if (errors.length === 0) {
    errors.push(...createSeedErrors(today));
  } else {
    const existingIds = new Set(errors.map((e) => e.id));
    for (const seed of createSeedErrors(today)) {
      if (!existingIds.has(seed.id) && seed.id.startsWith("seed_")) {
        errors.push(seed);
      }
    }
  }

  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions.map((s) => ({
        ...s,
        objectiveId: LEGACY_MODULE_MAP[s.objectiveId] || s.objectiveId || "mod_reflex"
      }))
    : [];

  const settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
  /* Migration douce des anciens modèles Gemini */
  if (/^gemini-2\./i.test(String(settings.model || ""))) {
    settings.model = DEFAULT_SETTINGS.model;
  } else if (settings.model === "gemini-3.5-flash") {
    settings.model = "gemini-3.6-flash";
  }

  const vocabCards = Array.isArray(p.vocabCards)
    ? p.vocabCards
        .filter((v) => v && v.word)
        .map((v) => ({
          ...v,
          drillCueFr: v.drillCueFr || v.meaningFr || v.word,
          domain: ["professional", "everyday", "idiomatic"].includes(v.domain)
            ? v.domain
            : "professional"
        }))
    : [];

  const next = {
    schema_version: SCHEMA_VERSION,
    profile: {
      ...initial.profile,
      ...p,
      level: parseCefr(p.level) || "B1",
      vocabCards,
      courseProgress: p.courseProgress && typeof p.courseProgress === "object" ? p.courseProgress : {},
      listening: p.listening && typeof p.listening === "object" ? p.listening : initial.profile.listening,
      activeSecondsByDay:
        p.activeSecondsByDay && typeof p.activeSecondsByDay === "object" ? p.activeSecondsByDay : {},
      activityDates: Array.isArray(p.activityDates) ? p.activityDates : [],
      baseline: sanitizeSkillSnapshot(p.baseline),
      skillHistory: Array.isArray(p.skillHistory)
        ? p.skillHistory.map(sanitizeSkillSnapshot).filter(Boolean).slice(-60)
        : []
    },
    sessions,
    errors,
    settings
  };

  return ensureDailyWordCard(next, today);
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return normalizeState(JSON.parse(raw));
      } catch {
        try {
          localStorage.setItem(`${STORAGE_KEY}:corrupt-backup`, raw);
        } catch {}
      }
    }
    for (const key of LEGACY_KEYS) {
      const prev = localStorage.getItem(key);
      if (prev) {
        try {
          return normalizeState(JSON.parse(prev));
        } catch {}
      }
    }
  } catch {}
  return createInitialState();
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, schema_version: SCHEMA_VERSION }));
  } catch {}
}

export function stripSecretsForExport(state) {
  return {
    ...state,
    settings: {
      ...state.settings,
      apiKey: "",
      gistToken: ""
    }
  };
}
