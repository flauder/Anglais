/* Moteur pédagogique : SRS, curriculum, similarité orale, profil de compétences CECRL. */

import {
  AI_SKILL_KEYS,
  ALL_SKILL_KEYS,
  CATEGORIES,
  CATEGORY_KEYS,
  CEFR_LEVELS,
  LEVEL_GATES,
  MODULES,
  PILLAR_SCORE,
  PILLAR_TIERS,
  SKILL_SCORE_MAP,
  SKILLS,
  SRS_INTERVALS
} from "../data/curriculum";
import { WORD_BANK } from "../data/content";
import { addDays, todayISO } from "./dates";

export function parseCefr(val) {
  const clean = String(val || "").toUpperCase().replace(/\s/g, "");
  return CEFR_LEVELS.includes(clean) ? clean : null;
}

export function normalizeText(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/['’]/g, "'")
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function makeRuleKey(ruleKey, category, targetText) {
  const clean = String(ruleKey || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  if (clean.length >= 4) return clean;
  const cat = CATEGORY_KEYS.includes(category) ? category : "sentence_structure";
  const slug = normalizeText(targetText)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return `${cat}_${slug || "rule"}`;
}

export function similarityScore(expected, actual) {
  const expWords = normalizeText(expected).split(" ").filter(Boolean);
  const actWords = normalizeText(actual).split(" ").filter(Boolean);
  if (!expWords.length || !actWords.length) return 0;
  const pool = [...actWords];
  let matched = 0;
  for (const w of expWords) {
    const idx = pool.indexOf(w);
    if (idx !== -1) {
      matched++;
      pool.splice(idx, 1);
    }
  }
  const recall = matched / expWords.length;
  const precision = matched / actWords.length;
  return recall + precision === 0 ? 0 : (2 * recall * precision) / (recall + precision);
}

export function findMissingWords(expected, actual) {
  const actWords = normalizeText(actual).split(" ").filter(Boolean);
  return String(expected || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const clean = normalizeText(word);
      const idx = actWords.indexOf(clean);
      if (idx !== -1) {
        actWords.splice(idx, 1);
        return { word, hit: true };
      }
      return { word, hit: false };
    });
}

export function mergeTranscripts(prev, next) {
  const a = String(prev || "").trim();
  const b = String(next || "").trim();
  if (!a) return b;
  if (!b) return a;
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (nb.startsWith(na)) return b;
  if (na.endsWith(nb)) return a;
  return `${a} ${b}`.trim();
}

export function containsPattern(pattern, utterances = []) {
  const tokens = normalizeText(pattern)
    .split(" ")
    .filter((w) => w.length >= 3);
  if (!tokens.length) return false;
  const joined = normalizeText(
    (utterances || []).map((u) => (typeof u === "string" ? u : u.transcript)).join(" ")
  );
  if (!joined) return false;
  const bag = new Set(joined.split(" ").filter(Boolean));
  return tokens.filter((t) => bag.has(t)).length >= Math.min(2, tokens.length);
}

export function computeCurriculum(sessions = [], errors = []) {
  const list = MODULES.map((mod) => {
    const minWords = mod.minWordsPerSession || 50;
    const passing = sessions.filter(
      (s) => s.objectiveId === mod.id && s.objectiveAchieved === true && (s.wordCount || 0) >= minWords
    );
    const distinctContexts = new Set(passing.map((s) => s.mode || "work")).size;
    const activeBlockers = errors.filter(
      (e) => e.status === "active" && mod.targetCategories.includes(e.category) && (e.recurrenceCount || 0) >= 1
    ).length;
    const criteriaMet = distinctContexts >= mod.requiredContexts && activeBlockers === 0;
    const pct = Math.min(100, Math.round((Math.min(distinctContexts, mod.requiredContexts) / mod.requiredContexts) * 100));
    return { ...mod, distinctContexts, activeBlockers, criteriaMet, pct };
  });

  const masteredSet = new Set();
  return list.map((mod) => {
    const prereqsMet = (mod.prerequisites || []).every((id) => masteredSet.has(id));
    const mastered = prereqsMet && mod.criteriaMet;
    if (mastered) masteredSet.add(mod.id);
    return { ...mod, prereqsMet, mastered };
  });
}

export function pickNextModule(errors = [], sessions = [], level = "B1") {
  const curr = computeCurriculum(sessions, errors);
  const open = curr.filter((m) => m.prereqsMet && !m.mastered);
  const activeErrs = errors.filter((e) => e.status === "active");
  if (!open.length) return curr[curr.length - 1];

  const scored = open.map((mod) => {
    const weight = activeErrs
      .filter((e) => mod.targetCategories.includes(e.category))
      .reduce((acc, e) => acc + 1 + (e.recurrenceCount || 0) * 2, 0);
    return { mod, weight };
  });
  scored.sort((a, b) => b.weight - a.weight);
  return scored[0].weight > 0
    ? scored[0].mod
    : open.find((m) => m.level === level) || open[0];
}

export function reviewCard(item, passed, today = todayISO()) {
  const copy = { ...item, lastSeen: today };
  if (passed) {
    copy.successfulReviews = (copy.successfulReviews || 0) + 1;
    if (copy.successfulReviews >= SRS_INTERVALS.length) {
      copy.status = "to_verify_live";
      copy.nextReview = addDays(30, today);
    } else {
      const idx = Math.min(copy.successfulReviews - 1, SRS_INTERVALS.length - 1);
      copy.nextReview = addDays(SRS_INTERVALS[idx], today);
    }
  } else {
    copy.successfulReviews = 0;
    copy.nextReview = addDays(1, today);
  }
  return copy;
}

export function mergeErrors(existing, newErrors = [], verifiedIds = [], utterances = [], today = todayISO()) {
  const list = existing.map((e) => ({ ...e }));
  const verifiedSet = new Set(verifiedIds || []);

  const normalized = (newErrors || [])
    .filter((e) => e && e.correctText && e.faultyText)
    .map((e) => {
      const cat = CATEGORY_KEYS.includes(e.category) ? e.category : "sentence_structure";
      const rk = makeRuleKey(e.ruleKey, cat, e.correctText);
      const turnIdx =
        typeof e.turnIndex === "number" && Number.isFinite(e.turnIndex) && utterances.length > 0
          ? Math.max(0, Math.min(utterances.length - 1, Math.round(e.turnIndex) - 1))
          : -1;
      const context = turnIdx >= 0 && utterances[turnIdx] ? utterances[turnIdx].transcript : "";
      return { ...e, category: cat, ruleKey: rk, context };
    });

  list.forEach((item) => {
    const recurred = normalized.some(
      (n) =>
        (item.ruleKey && n.ruleKey && item.ruleKey === n.ruleKey) ||
        normalizeText(item.correctText) === normalizeText(n.correctText)
    );
    if (recurred) {
      item.status = "active";
      item.successfulReviews = 0;
      item.recurrenceCount = (item.recurrenceCount || 0) + 1;
      item.nextReview = addDays(1, today);
      item.lastSeen = today;
    } else if (
      item.status === "to_verify_live" &&
      verifiedSet.has(item.id) &&
      containsPattern(item.correctText, utterances)
    ) {
      item.status = "extinct";
      item.lastSeen = today;
    }
  });

  normalized.forEach((n, idx) => {
    const exists = list.some(
      (item) =>
        (item.ruleKey && n.ruleKey && item.ruleKey === n.ruleKey) ||
        normalizeText(item.correctText) === normalizeText(n.correctText)
    );
    if (!exists) {
      list.push({
        id: `err_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        ruleKey: n.ruleKey,
        faultyText: n.faultyText.trim(),
        correctText: n.correctText.trim(),
        reformulationChallenge: (n.reformulationChallenge || "").trim(),
        category: n.category,
        note: (n.note || "").trim(),
        drillCueFr: (n.drillCueFr || n.correctText).trim(),
        drillTargetEn: (n.drillTargetEn || n.correctText).trim(),
        context: n.context || "",
        successfulReviews: 0,
        recurrenceCount: 0,
        nextReview: addDays(SRS_INTERVALS[0], today),
        firstSeen: today,
        lastSeen: today,
        status: "active"
      });
    }
  });

  return list;
}

export function mergeVocab(existing = [], newWords = [], verifiedIds = [], utterances = [], today = todayISO()) {
  const list = existing.map((v) => ({ ...v }));
  const verifiedSet = new Set(verifiedIds || []);

  list.forEach((item) => {
    if (
      item.status === "to_verify_live" &&
      verifiedSet.has(item.id) &&
      containsPattern(item.word, utterances)
    ) {
      item.status = "extinct";
      item.lastSeen = today;
    }
  });

  (newWords || []).forEach((w, idx) => {
    if (!w || !w.word) return;
    const word = w.word.trim();
    const norm = normalizeText(word);
    if (!norm || list.some((x) => normalizeText(x.word) === norm)) return;
    list.push({
      id: `voc_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      word,
      meaningFr: (w.meaningFr || word).trim(),
      exampleEn: (w.exampleEn || word).trim(),
      drillCueFr: (w.drillCueFr || w.meaningFr || word).trim(),
      context: (w.context || "").trim(),
      domain: ["professional", "everyday", "idiomatic"].includes(w.domain) ? w.domain : "professional",
      successfulReviews: 0,
      nextReview: addDays(SRS_INTERVALS[0], today),
      firstSeen: today,
      lastSeen: today,
      status: "active"
    });
  });

  return list.slice(-200);
}

export function updateLevel(profile, reportedLevel, sessionId, wordCount, errors = [], sessions = [], pillars = null, today = todayISO()) {
  const parsed = parseCefr(reportedLevel);
  if (!parsed || wordCount < 50) return profile;

  const validPillars =
    pillars &&
    PILLAR_TIERS.includes(pillars.grammar) &&
    PILLAR_TIERS.includes(pillars.vocabulary) &&
    PILLAR_TIERS.includes(pillars.fluency) &&
    PILLAR_TIERS.includes(pillars.comprehension)
      ? pillars
      : null;

  const assessments = [
    ...(profile.levelAssessments || []),
    { date: today, level: parsed, sessionId, pillars: validPillars }
  ].slice(-12);

  const recent = assessments.slice(-3);
  const currentIdx = CEFR_LEVELS.indexOf(profile.level);
  const avgIdx = recent.reduce((acc, a) => acc + CEFR_LEVELS.indexOf(a.level), 0) / recent.length;
  const curr = computeCurriculum(sessions, errors);
  const masteredCount = curr.filter((m) => m.mastered).length;
  const withPillars = recent.filter((a) => a.pillars);
  const avgPillar = (key) =>
    withPillars.length
      ? withPillars.reduce((acc, a) => acc + (PILLAR_SCORE[a.pillars[key]] || 0), 0) / withPillars.length
      : 0;

  let nextLevel = profile.level;
  const candidate = CEFR_LEVELS[currentIdx + 1];
  const gate = LEVEL_GATES[candidate];
  const minScore = gate ? PILLAR_SCORE[gate.minTier] : 99;
  const pillarsOk =
    gate &&
    withPillars.length >= 3 &&
    avgPillar("grammar") >= minScore &&
    avgPillar("vocabulary") >= minScore &&
    avgPillar("fluency") >= minScore &&
    avgPillar("comprehension") >= minScore;

  if (recent.length >= 3 && avgIdx >= currentIdx + 1 && gate && masteredCount >= gate.minModules && pillarsOk) {
    nextLevel = candidate;
  } else if (recent.length >= 3 && avgIdx <= currentIdx - 1 && currentIdx > 0) {
    nextLevel = CEFR_LEVELS[currentIdx - 1];
  }

  return {
    ...profile,
    level: nextLevel,
    levelConfidence: assessments.length >= 3 ? "high" : assessments.length >= 1 ? "medium" : "low",
    levelAssessments: assessments
  };
}

export function pickWordOfDay(today = todayISO()) {
  const days = Math.floor(new Date(`${today}T12:00:00Z`).getTime() / 86400000);
  const idx = ((days % WORD_BANK.length) + WORD_BANK.length) % WORD_BANK.length;
  return WORD_BANK[idx];
}

export function makeDailyVocabId(word) {
  return `voc_wotd_${normalizeText(word).replace(/[^a-z0-9]+/g, "_").slice(0, 40)}`;
}

export function ensureDailyWordCard(state, today = todayISO()) {
  const wotd = pickWordOfDay(today);
  const cards = state.profile.vocabCards || [];
  const id = makeDailyVocabId(wotd.word);
  if (cards.some((c) => c.id === id || normalizeText(c.word) === normalizeText(wotd.word))) {
    return state;
  }
  const card = {
    id,
    word: wotd.word,
    meaningFr: wotd.meaningFr,
    exampleEn: wotd.exampleEn,
    drillCueFr: wotd.drillCueFr || wotd.meaningFr,
    context: "Mot du jour",
    domain: wotd.domain || "professional",
    successfulReviews: 0,
    nextReview: today,
    firstSeen: today,
    lastSeen: today,
    status: "active"
  };
  return {
    ...state,
    profile: { ...state.profile, vocabCards: [...cards, card].slice(-200) }
  };
}

export function pickRecommendedCourses(errors = [], courseProgress = {}, courses = [], limit = 2) {
  const scores = {};
  errors
    .filter((e) => e.status === "active" || e.status === "to_verify_live")
    .forEach((e) => {
      scores[e.category] = (scores[e.category] || 0) + 1 + (e.recurrenceCount || 0) * 2;
    });

  const ranked = courses.map((c) => {
    const errScore = c.categories.reduce((acc, cat) => acc + (scores[cat] || 0), 0);
    const prog = courseProgress[c.id];
    const done = prog && prog.bestPct >= 80;
    const reason =
      errScore > 0
        ? `Tu as ${errScore > 1 ? "plusieurs erreurs récentes" : "une erreur récente"} sur : ${c.categories
            .map((k) => CATEGORIES[k])
            .join(", ")}.`
        : !prog
          ? "Pas encore vu."
          : `Meilleur score : ${prog.bestPct} %.`;
    return { course: c, score: errScore * 10 + (done ? -5 : 2), reason };
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, limit);
}

export function shuffleQuiz(q, rng = Math.random) {
  const order = q.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...q,
    options: order.map((i) => q.options[i]),
    answer: order.indexOf(q.answer)
  };
}

export function recordCourseProgress(progress = {}, courseId, score, total, today = todayISO()) {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const prev = progress[courseId] || { attempts: 0, bestPct: 0, lastAt: "" };
  return {
    ...progress,
    [courseId]: {
      attempts: prev.attempts + 1,
      bestPct: Math.max(prev.bestPct || 0, pct),
      lastAt: today
    }
  };
}

export function recordListeningResult(listening = { attempts: 0, passed: 0, recent: [] }, text, score, passed, today = todayISO()) {
  const recent = [
    ...(listening.recent || []),
    { date: today, text, score: Math.round(score * 100), passed: !!passed }
  ].slice(-30);
  return {
    attempts: (listening.attempts || 0) + 1,
    passed: (listening.passed || 0) + (passed ? 1 : 0),
    recent
  };
}

export function skillToNumber(level) {
  return SKILL_SCORE_MAP[level] || 0;
}

export function latencyToCefr(latencyMs) {
  if (typeof latencyMs !== "number" || !Number.isFinite(latencyMs)) return null;
  if (latencyMs < 1000) return "C1";
  if (latencyMs < 1600) return "B2+";
  if (latencyMs < 2600) return "B2";
  if (latencyMs < 4000) return "B1+";
  if (latencyMs < 6000) return "B1";
  return "A2+";
}

export function buildSkillProfile(rawSkills, avgLatencyMs = null) {
  if (!rawSkills || typeof rawSkills !== "object") return null;
  const out = {};
  let valid = 0;
  for (const key of AI_SKILL_KEYS) {
    const lvl = parseCefr(rawSkills[key]);
    if (lvl) {
      out[key] = lvl;
      valid++;
    }
  }
  if (valid < 4) return null;
  const fallback = out.fluency || "B1";
  AI_SKILL_KEYS.forEach((k) => {
    if (!out[k]) out[k] = fallback;
  });
  out.reactivity = latencyToCefr(avgLatencyMs) || out.fluency;
  return out;
}

export function sanitizeSkillSnapshot(snap) {
  if (!snap || typeof snap !== "object" || typeof snap.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(snap.date)) {
    return null;
  }
  const level = parseCefr(snap.level);
  if (!level || !snap.skills || typeof snap.skills !== "object") return null;
  const skills = {};
  for (const k of ALL_SKILL_KEYS) {
    const lvl = parseCefr(snap.skills[k]);
    if (!lvl) return null;
    skills[k] = lvl;
  }
  return { date: snap.date, kind: snap.kind === "test" ? "test" : "session", level, skills };
}

export function averageSkills(snapshots) {
  if (!snapshots || !snapshots.length) return null;
  const out = {};
  for (const k of ALL_SKILL_KEYS) {
    const avg = snapshots.reduce((acc, s) => acc + CEFR_LEVELS.indexOf(s.skills[k]), 0) / snapshots.length;
    out[k] = CEFR_LEVELS[Math.max(0, Math.min(CEFR_LEVELS.length - 1, Math.round(avg)))];
  }
  return out;
}

export function recordSkillSnapshot(profile, rawSnap) {
  const clean = sanitizeSkillSnapshot(rawSnap);
  if (!clean) return profile;
  const history = [...(profile.skillHistory || []), clean].slice(-60);
  const baseline = profile.baseline || (clean.kind === "test" ? clean : null);
  return { ...profile, baseline, skillHistory: history };
}

export function computeSkillProgress(profile) {
  const baseline = profile.baseline || null;
  const recent = (profile.skillHistory || [])
    .filter((s) => !baseline || s.date >= baseline.date)
    .filter((s) => s !== baseline)
    .slice(-3);
  const current = recent.length ? averageSkills(recent) : baseline ? baseline.skills : null;
  const rows = SKILLS.map((sk) => {
    const from = baseline ? baseline.skills[sk.key] : null;
    const to = current ? current[sk.key] : null;
    const delta = from && to ? CEFR_LEVELS.indexOf(to) - CEFR_LEVELS.indexOf(from) : 0;
    return { ...sk, from, to, delta };
  });
  return {
    baseline,
    current,
    rows,
    stepsGained: rows.reduce((acc, r) => acc + Math.max(0, r.delta), 0),
    sampleCount: recent.length
  };
}
