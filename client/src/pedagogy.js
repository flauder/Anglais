import { normalizeAbility, initAbility } from "./ability.js";
import { STARTER_REFLEX_CARDS, WORD_OF_THE_DAY_BANK } from "./content.js";

export const SCHEMA_VERSION = 17;
export const INTERVALS = [1, 3, 7, 16];
export const DEFAULT_TARGET_LEVEL = "B2";

export const CATEGORIES = {
  reflex_pattern: "Structure réflexe",
  french_transfer: "Calque du français",
  tense_aspect: "Temps et aspect",
  article_determiner: "Article et déterminant",
  preposition: "Préposition",
  lexical_choice: "Choix lexical",
  register: "Registre et nuance",
  sentence_structure: "Structure de phrase",
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);

export const VALID_LEVELS = ["A2", "A2+", "B1", "B1+", "B2", "B2+", "C1"];
export const VALID_STATUSES = ["active", "to_verify_live", "extinct"];
export const VALID_TIERS = ["fragile", "developing", "solid", "mastered"];

export const TIER_LABELS_FR = {
  fragile: "Fragile",
  developing: "En cours",
  solid: "Solide",
  mastered: "Maîtrisé",
};

export const TIER_RANK = { fragile: 1, developing: 2, solid: 3, mastered: 4 };

export const LEVEL_REQUIREMENTS = {
  "A2+": { minTier: "developing", minModules: 0 },
  B1: { minTier: "developing", minModules: 1 },
  "B1+": { minTier: "solid", minModules: 2 },
  B2: { minTier: "solid", minModules: 3 },
  "B2+": { minTier: "solid", minModules: 4 },
  C1: { minTier: "mastered", minModules: 5 },
};

export const COACH_PERSONAS = [
  {
    id: "partner",
    label: "Partenaire exigeant",
    prompt:
      "You are a warm, intellectually curious and demanding English conversation partner. You push for clarity and concrete examples.",
  },
  {
    id: "exec",
    label: "Dirigeant en réunion",
    prompt:
      "You are a senior executive in a fast-paced international company. You ask sharp follow-up questions about trade-offs, risks and decisions.",
  },
  {
    id: "recruiter",
    label: "Recruteur senior",
    prompt:
      "You are an experienced international recruiter conducting a behavioural and strategic interview. You probe leadership impact and lessons learned.",
  },
  {
    id: "negotiator",
    label: "Négociateur",
    prompt:
      "You are a sharp stakeholder pushing back politely on proposals. You test the user's ability to nuance, concede a point and defend a position under pressure.",
  },
];

/* ------------------------------------------------------------------ */
/* Parcours : 6 modules, du plus concret au plus nuancé                */
/* ------------------------------------------------------------------ */

export const CURRICULUM_MODULES = [
  {
    id: "mod_reflex",
    level: "B1",
    prerequisites: [],
    title: "Structures réflexes",
    description:
      "Automatiser I want you to, I think that, It depends on, et éliminer les calques les plus fréquents du français.",
    criteria:
      "Phrases claires à l'ordre sujet-verbe-complément, emploi juste de want someone to, depend on et des prépositions courantes.",
    exampleExpected: "I think that it depends on how quickly we can align the team.",
    objectivePrompt:
      "Ask the user about concrete work situations, decisions and needs, so that he naturally has to say what he wants other people to do, give an opinion and explain what something depends on.",
    targetCategories: ["reflex_pattern", "french_transfer", "article_determiner"],
    requiredContexts: 2,
    minWordsPerSession: 50,
  },
  {
    id: "mod_past_present",
    level: "B1",
    prerequisites: ["mod_reflex"],
    title: "Passé et durée",
    description:
      "Raconter un projet terminé au prétérit et relier le passé au présent avec le present perfect, for, since et ago.",
    criteria:
      "Distinction nette entre action terminée et situation toujours en cours, prépositions de temps maîtrisées.",
    exampleExpected: "We launched the tool two years ago, and we have been improving it since January.",
    objectivePrompt:
      "Ask about completed projects, career timeline and ongoing initiatives, how long things have been happening and what has changed recently.",
    targetCategories: ["tense_aspect", "preposition"],
    requiredContexts: 2,
    minWordsPerSession: 60,
  },
  {
    id: "mod_opinions",
    level: "B1+",
    prerequisites: ["mod_past_present"],
    title: "Justifier et comparer",
    description:
      "Expliquer le pourquoi d'une décision en articulant causes, conséquences et comparaisons.",
    criteria:
      "Phrases articulées avec connecteurs logiques (whereas, despite, therefore) et choix lexical juste.",
    exampleExpected: "Although the first option was cheaper, we chose the second one because it scales better.",
    objectivePrompt:
      "Ask the user to compare options and justify past or upcoming decisions using clear logical connectors.",
    targetCategories: ["sentence_structure", "lexical_choice"],
    requiredContexts: 2,
    minWordsPerSession: 70,
  },
  {
    id: "mod_tradeoffs",
    level: "B2",
    prerequisites: ["mod_opinions"],
    title: "Hypothèses, nuance et désaccord",
    description:
      "Formuler des hypothèses et exprimer un désaccord professionnel avec tact.",
    criteria:
      "Maîtrise des conditionnels et registre adapté à un contexte exigeant.",
    exampleExpected: "While I understand your point, if we delayed the launch, we would miss the Q4 window.",
    objectivePrompt:
      "Challenge the user with trade-offs, hypothetical scenarios (what if...) and polite disagreements to test conditional structures and register.",
    targetCategories: ["sentence_structure", "register"],
    requiredContexts: 3,
    minWordsPerSession: 80,
  },
  {
    id: "mod_synthesis",
    level: "B2+",
    prerequisites: ["mod_tradeoffs"],
    title: "Synthèse et reformulation",
    description:
      "Résumer un problème complexe et reformuler sa pensée sous contrainte sans perdre en précision.",
    criteria:
      "Densité lexicale élevée, peu de répétitions et structures syntaxiques fluides.",
    exampleExpected: "To put it simply, the bottleneck is not computing power, it is data governance across teams.",
    objectivePrompt:
      "Present a complex operational dilemma and ask the user to synthesise the core issue and propose a nuanced strategy.",
    targetCategories: ["lexical_choice", "sentence_structure"],
    requiredContexts: 3,
    minWordsPerSession: 90,
  },
  {
    id: "mod_c1",
    level: "C1",
    prerequisites: ["mod_synthesis"],
    title: "Négociation et précision idiomatique",
    description:
      "Argumenter, négocier et rebondir spontanément avec un registre idiomatique.",
    criteria:
      "Registre idiomatique naturel, nuance fine et aucune erreur récurrente sur l'échange.",
    exampleExpected: "Had we anticipated that shift earlier, we could have turned a constraint into an edge.",
    objectivePrompt:
      "Engage in a high-stakes negotiation or abstract debate, probing idiomatic precision, register shifts and spontaneous agility.",
    targetCategories: ["lexical_choice", "register"],
    requiredContexts: 3,
    minWordsPerSession: 100,
  },
];

/* Correspondance des identifiants de modules des versions précédentes */
export const MODULE_ID_MAP = {
  mod_a2_facts: "mod_reflex",
  mod_a2p_past_events: "mod_past_present",
  mod_b1_durations: "mod_past_present",
  mod_b1p_opinions: "mod_opinions",
  mod_b2_tradeoffs: "mod_tradeoffs",
  mod_b2p_synthesis: "mod_synthesis",
  mod_c1_idiomatic: "mod_c1",
};

export function evaluateCurriculumProgress(sessions = [], errors = []) {
  const preliminary = CURRICULUM_MODULES.map((mod) => {
    const minWords = mod.minWordsPerSession || 50;
    const passed = sessions.filter(
      (s) => s.objectiveId === mod.id && s.objectiveAchieved === true && (s.wordCount || 0) >= minWords
    );
    const distinctContexts = new Set(passed.map((s) => s.mode || "work")).size;
    const activeBlockers = errors.filter(
      (e) => e.status === "active" && mod.targetCategories.includes(e.category) && (e.recurrenceCount || 0) >= 1
    ).length;
    const criteriaMet = distinctContexts >= mod.requiredContexts && activeBlockers === 0;
    const pct = Math.min(100, Math.round((Math.min(distinctContexts, mod.requiredContexts) / mod.requiredContexts) * 100));
    return { ...mod, distinctContexts, activeBlockers, criteriaMet, pct };
  });

  const masteredIds = new Set();
  return preliminary.map((mod) => {
    const prereqsMet = (mod.prerequisites || []).every((pid) => masteredIds.has(pid));
    const mastered = prereqsMet && mod.criteriaMet;
    if (mastered) masteredIds.add(mod.id);
    return { ...mod, prereqsMet, mastered };
  });
}

/* Progression vers le niveau cible : seuls comptent les modules jusqu'au niveau visé. */
export function computeRoadmapProgress(sessions = [], errors = [], targetLevel = DEFAULT_TARGET_LEVEL) {
  const targetIdx = Math.max(0, VALID_LEVELS.indexOf(targetLevel));
  const modules = evaluateCurriculumProgress(sessions, errors).filter(
    (m) => VALID_LEVELS.indexOf(m.level) <= targetIdx
  );
  if (!modules.length) return 0;
  const total = modules.reduce((sum, m) => sum + (m.mastered ? 100 : m.pct), 0);
  return Math.round(total / modules.length);
}

export function selectAdaptiveModule(errors = [], sessions = [], currentLevel = "B1") {
  const progress = evaluateCurriculumProgress(sessions, errors);
  const unlocked = progress.filter((m) => m.prereqsMet && !m.mastered);
  const active = errors.filter((e) => e.status === "active");

  if (active.length > 0 && unlocked.length > 0) {
    const ranked = unlocked
      .map((mod) => {
        const weight = active
          .filter((e) => mod.targetCategories.includes(e.category))
          .reduce((sum, e) => sum + 1 + (e.recurrenceCount || 0) * 2, 0);
        return { mod, weight };
      })
      .sort((a, b) => b.weight - a.weight);
    if (ranked[0] && ranked[0].weight > 0) return ranked[0].mod;
  }
  if (unlocked.length > 0) return unlocked[0];
  return progress.find((m) => m.level === currentLevel) || progress[progress.length - 1];
}

/* ------------------------------------------------------------------ */
/* Dates, série de jours, temps passé                                  */
/* ------------------------------------------------------------------ */

export function toLocalISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(days, fromISO) {
  const d = fromISO ? new Date(`${fromISO}T12:00:00`) : new Date();
  d.setDate(d.getDate() + days);
  return toLocalISO(d);
}

export function lastNDays(n, today = toLocalISO()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDaysISO(-i, today));
  return out;
}

export function computeStreak(activityDates = [], today = toLocalISO()) {
  const days = Array.from(
    new Set(
      (activityDates || [])
        .map((d) => String(d || "").slice(0, 10))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    )
  ).sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));

  if (!days.length) return { current: 0, best: 0, practicedToday: false };

  const practicedToday = days[0] === today;
  const yesterday = addDaysISO(-1, today);

  let current = 0;
  if (days[0] === today || days[0] === yesterday) {
    current = 1;
    let cursor = days[0];
    for (let i = 1; i < days.length; i++) {
      if (days[i] === addDaysISO(-1, cursor)) {
        current++;
        cursor = days[i];
      } else break;
    }
  }

  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    if (days[i] === addDaysISO(-1, days[i - 1])) {
      run++;
      if (run > best) best = run;
    } else run = 1;
  }
  return { current, best: Math.max(best, current), practicedToday };
}

/* Un jour compte dans la série seulement après un vrai exercice (pas une simple ouverture). */
export function markActivity(profile, today = toLocalISO()) {
  const dates = Array.isArray(profile.activityDates) ? profile.activityDates : [];
  if (dates.includes(today)) return profile;
  return { ...profile, activityDates: [...dates, today].sort().slice(-365) };
}

/* Temps passé dans l'app (onglet visible), par jour. */
export function addActiveSeconds(profile, seconds, today = toLocalISO()) {
  const byDay = { ...(profile.activeSecondsByDay || {}) };
  byDay[today] = (byDay[today] || 0) + seconds;
  const keys = Object.keys(byDay).sort();
  while (keys.length > 120) delete byDay[keys.shift()];
  return {
    ...profile,
    activeSecondsByDay: byDay,
    totalActiveSec: (profile.totalActiveSec || 0) + seconds,
  };
}

/* ------------------------------------------------------------------ */
/* Texte : normalisation, similarité, preuves                          */
/* ------------------------------------------------------------------ */

export function normalizeLevel(level) {
  const value = String(level || "").toUpperCase().replace(/\s/g, "");
  return VALID_LEVELS.includes(value) ? value : null;
}

export function normText(t) {
  return String(t || "")
    .toLocaleLowerCase("en-US")
    .replace(/[’‘]/g, "'")
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/[^a-z0-9'\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeRuleKey(rawKey, category, fallbackText) {
  const cleaned = String(rawKey || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  if (cleaned.length >= 4) return `${category}:${cleaned}`;
  const slug = normText(fallbackText)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return `${category}:${slug || "general"}`;
}

export function similarity(a, b) {
  const A = normText(a).split(" ").filter(Boolean);
  const B = normText(b).split(" ").filter(Boolean);
  if (!A.length || !B.length) return 0;
  const pool = [...B];
  let hit = 0;
  A.forEach((w) => {
    const i = pool.indexOf(w);
    if (i > -1) {
      hit++;
      pool.splice(i, 1);
    }
  });
  const p = hit / A.length;
  const r = hit / B.length;
  return p + r === 0 ? 0 : (2 * p * r) / (p + r);
}

/* Mots de la cible présents ou absents dans la réponse (dictée). */
export function wordDiff(target, answer) {
  const pool = normText(answer).split(" ").filter(Boolean);
  return String(target || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => {
      const clean = normText(raw);
      const i = pool.indexOf(clean);
      if (i > -1) {
        pool.splice(i, 1);
        return { word: raw, ok: true };
      }
      return { word: raw, ok: clean === "" };
    });
}

/* Fusionne un segment reconnu à la voix sans dupliquer (bug connu de la reconnaissance continue sur Android). */
export function mergeSpeech(base, incoming) {
  const b = String(base || "").trim();
  const inc = String(incoming || "").trim();
  if (!inc) return b;
  if (!b) return inc;
  const nb = normText(b);
  const ni = normText(inc);
  if (!ni) return b;
  if (ni === nb) return inc.length >= b.length ? inc : b;
  if (ni.startsWith(nb)) return inc;
  if (nb.endsWith(ni)) return b;
  return `${b} ${inc}`;
}

export function hasTranscriptEvidence(targetPhrase, utterances = []) {
  const tokens = normText(targetPhrase)
    .split(" ")
    .filter((w) => w.length >= 3);
  if (tokens.length === 0) return false;
  const fullSpeech = normText((utterances || []).map((u) => (typeof u === "string" ? u : u.transcript)).join(" "));
  if (!fullSpeech) return false;
  if (fullSpeech.includes(normText(targetPhrase))) return true;
  const speechWords = new Set(fullSpeech.split(" ").filter(Boolean));
  const matched = tokens.filter((tok) => speechWords.has(tok)).length;
  return matched / tokens.length >= 0.6;
}

export function isSameRule(existingErr, candidate) {
  if (!existingErr || !candidate) return false;
  if (existingErr.ruleKey && candidate.ruleKey && existingErr.ruleKey === candidate.ruleKey) return true;
  return (
    existingErr.category === candidate.category &&
    (similarity(existingErr.faultyText, candidate.faultyText) > 0.72 ||
      similarity(existingErr.correctText, candidate.correctText) > 0.82)
  );
}

/* ------------------------------------------------------------------ */
/* Répétition espacée et réconciliation après session                  */
/* ------------------------------------------------------------------ */

export function applySpacedReview(item, success, today = toLocalISO()) {
  const next = { ...item };
  if (success) {
    next.successfulReviews = (next.successfulReviews || 0) + 1;
    const idx = Math.min(next.successfulReviews - 1, INTERVALS.length - 1);
    next.nextReview = addDaysISO(INTERVALS[idx], today);
    next.status = next.successfulReviews >= INTERVALS.length ? "to_verify_live" : "active";
  } else {
    next.successfulReviews = 0;
    next.recurrenceCount = (next.recurrenceCount || 0) + 1;
    next.nextReview = addDaysISO(1, today);
    next.status = "active";
  }
  next.lastReview = today;
  return next;
}

export function reconcileLiveVerification(errors, newFoundErrors = [], verifiedTargetIds = [], utterances = [], today = toLocalISO()) {
  const existing = errors.map((e) => ({ ...e }));
  const found = Array.isArray(newFoundErrors) ? newFoundErrors : [];
  const verifiedSet = new Set(Array.isArray(verifiedTargetIds) ? verifiedTargetIds.map(String) : []);

  const normalizedFound = found
    .filter((raw) => raw && typeof raw.faultyText === "string" && typeof raw.correctText === "string")
    .map((raw) => {
      const cat = CATEGORY_KEYS.includes(raw.category) ? raw.category : "sentence_structure";
      const ruleKey = normalizeRuleKey(raw.ruleKey, cat, raw.correctText);
      const turnIdx =
        typeof raw.turnIndex === "number" && Number.isFinite(raw.turnIndex) && utterances.length > 0
          ? Math.max(0, Math.min(utterances.length - 1, Math.round(raw.turnIndex) - 1))
          : -1;
      const context = turnIdx >= 0 && utterances[turnIdx] ? utterances[turnIdx].transcript : "";
      return { ...raw, category: cat, ruleKey, context };
    });

  existing.forEach((item) => {
    const relapsed = normalizedFound.some((f) => isSameRule(item, f));
    if (relapsed) {
      item.status = "active";
      item.successfulReviews = 0;
      item.recurrenceCount = (item.recurrenceCount || 0) + 1;
      item.nextReview = addDaysISO(1, today);
      item.lastSeen = today;
    } else if (
      item.status === "to_verify_live" &&
      verifiedSet.has(item.id) &&
      hasTranscriptEvidence(item.correctText, utterances)
    ) {
      item.status = "extinct";
      item.verifiedLiveAt = today;
    }
  });

  normalizedFound.slice(0, 5).forEach((raw, idx) => {
    const alreadyTracked = existing.some((e) => e.status !== "extinct" && isSameRule(e, raw));
    if (!alreadyTracked) {
      existing.push({
        id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        ruleKey: raw.ruleKey,
        faultyText: raw.faultyText.trim(),
        correctText: raw.correctText.trim(),
        reformulationChallenge: String(raw.reformulationChallenge || "").trim(),
        context: raw.context || "",
        category: raw.category,
        note: String(raw.note || "").trim(),
        drillCueFr: String(raw.drillCueFr || raw.correctText).trim(),
        drillTargetEn: String(raw.drillTargetEn || raw.correctText).trim(),
        successfulReviews: 0,
        recurrenceCount: 0,
        nextReview: addDaysISO(INTERVALS[0], today),
        firstSeen: today,
        lastSeen: today,
        status: "active",
      });
    }
  });
  return existing;
}

export function reconcileVocabCards(existingCards = [], incomingWords = [], verifiedVocabIds = [], utterances = [], today = toLocalISO()) {
  const cards = existingCards.map((c) => ({ ...c }));
  const verifiedSet = new Set(Array.isArray(verifiedVocabIds) ? verifiedVocabIds.map(String) : []);

  cards.forEach((card) => {
    if (card.status === "to_verify_live" && verifiedSet.has(card.id) && hasTranscriptEvidence(card.word, utterances)) {
      card.status = "extinct";
      card.verifiedLiveAt = today;
    }
  });

  (Array.isArray(incomingWords) ? incomingWords : []).slice(0, 4).forEach((raw, idx) => {
    if (!raw || typeof raw.word !== "string" || !raw.word.trim()) return;
    const word = raw.word.trim();
    if (cards.some((c) => normText(c.word) === normText(word))) return;
    cards.push({
      id: `voc_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      word,
      meaningFr: String(raw.meaningFr || "").trim(),
      exampleEn: String(raw.exampleEn || raw.context || word).trim(),
      drillCueFr: String(raw.drillCueFr || raw.meaningFr || word).trim(),
      context: String(raw.context || "").trim(),
      domain: ["professional", "everyday", "idiomatic"].includes(raw.domain) ? raw.domain : "professional",
      successfulReviews: 0,
      recurrenceCount: 0,
      nextReview: addDaysISO(INTERVALS[0], today),
      firstSeen: today,
      status: "active",
    });
  });
  return cards.slice(-300);
}

/* ------------------------------------------------------------------ */
/* Niveau : preuves accumulées, promotion d'un cran à la fois          */
/* ------------------------------------------------------------------ */

export function updateLevelEvidence(profile, proposedLevel, sessionId, wordCount, errors = [], sessions = [], pillars = null, date = toLocalISO()) {
  const level = normalizeLevel(proposedLevel);
  if (!level || wordCount < 50) {
    return { ...profile, levelConfidence: profile.levelConfidence || "low" };
  }

  const validPillars =
    pillars &&
    VALID_TIERS.includes(pillars.grammar) &&
    VALID_TIERS.includes(pillars.vocabulary) &&
    VALID_TIERS.includes(pillars.fluency) &&
    VALID_TIERS.includes(pillars.comprehension)
      ? pillars
      : null;

  const assessments = [...(profile.levelAssessments || []), { level, sessionId, date, wordCount, pillars: validPillars }].slice(-20);

  const currentIdx = Math.max(0, VALID_LEVELS.indexOf(profile.level || "B1"));
  const nextLevel = VALID_LEVELS[Math.min(VALID_LEVELS.length - 1, currentIdx + 1)];

  const recentWithPillars = assessments.slice(-4).filter((a) => a && a.pillars);
  const minRankAcross = (key) =>
    recentWithPillars.length ? Math.min(...recentWithPillars.map((a) => TIER_RANK[a.pillars[key]] || 0)) : 0;

  const progress = evaluateCurriculumProgress(sessions, errors);
  const masteredModulesCount = progress.filter((m) => m.mastered).length;
  const persistentErrorsCount = errors.filter((e) => e.status === "active" && (e.recurrenceCount || 0) >= 2).length;

  const recentLevels = assessments.slice(-5).map((a) => VALID_LEVELS.indexOf(a.level));
  const votesAtOrAboveNext = recentLevels.filter((idx) => idx >= currentIdx + 1).length;

  let confidence = "low";
  if (votesAtOrAboveNext >= 2) confidence = "medium";

  const req = LEVEL_REQUIREMENTS[nextLevel];
  const requiredRank = req ? TIER_RANK[req.minTier] : 99;
  const meetsAllFourPillars =
    req &&
    recentWithPillars.length >= 3 &&
    minRankAcross("grammar") >= requiredRank &&
    minRankAcross("vocabulary") >= requiredRank &&
    minRankAcross("fluency") >= requiredRank &&
    minRankAcross("comprehension") >= requiredRank;

  const canPromoteOneStep =
    nextLevel !== profile.level &&
    votesAtOrAboveNext >= 3 &&
    meetsAllFourPillars &&
    masteredModulesCount >= req.minModules &&
    persistentErrorsCount === 0;

  if (canPromoteOneStep) {
    return { ...profile, level: nextLevel, levelConfidence: "high", levelAssessments: assessments };
  }
  return { ...profile, level: profile.level || "B1", levelConfidence: confidence, levelAssessments: assessments };
}

export function computeWindowStats(sessions = [], errors = [], days = 30, nowMs = Date.now()) {
  const cutoff = nowMs - days * 86400000;
  const recent = sessions.filter((s) => {
    const t = Date.parse(s.date);
    return !Number.isNaN(t) && t >= cutoff;
  });
  const spokenMs = recent.reduce((sum, s) => sum + (Number(s.spokenMs) || 0), 0);
  const words = recent.reduce((sum, s) => sum + (Number(s.wordCount) || 0), 0);
  const lats = recent.map((s) => s.avgLatencyMs).filter((x) => typeof x === "number" && Number.isFinite(x));
  const avgLatencyMs = lats.length ? Math.round(lats.reduce((a, b) => a + b, 0) / lats.length) : null;
  const cutoffISO = toLocalISO(new Date(cutoff));
  const extinctInWindow = errors.filter(
    (e) => e.status === "extinct" && typeof e.verifiedLiveAt === "string" && e.verifiedLiveAt >= cutoffISO
  ).length;
  return { days, sessionCount: recent.length, spokenMs, words, avgLatencyMs, extinctInWindow };
}

/* ------------------------------------------------------------------ */
/* Expression du jour                                                  */
/* ------------------------------------------------------------------ */

export function getWordOfTheDay(dateISO = toLocalISO()) {
  const days = Math.floor(new Date(`${dateISO}T12:00:00Z`).getTime() / 86400000);
  return WORD_OF_THE_DAY_BANK[Math.abs(days) % WORD_OF_THE_DAY_BANK.length];
}

export function wordCardId(word) {
  return `wotd_${String(word).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")}`;
}

export function buildWordCard(entry, today = toLocalISO()) {
  return {
    id: wordCardId(entry.word),
    word: entry.word,
    meaningFr: entry.meaningFr,
    exampleEn: entry.exampleEn,
    drillCueFr: entry.cueFr,
    context: "Expression du jour",
    domain: entry.domain,
    successfulReviews: 0,
    recurrenceCount: 0,
    nextReview: today,
    firstSeen: today,
    status: "active",
  };
}

/* Ajoute l'expression du jour aux révisions si elle n'y est pas déjà. */
export function ensureWordCard(state, today = toLocalISO()) {
  const entry = getWordOfTheDay(today);
  const cards = state.profile.vocabCards || [];
  const id = wordCardId(entry.word);
  if (cards.some((c) => c.id === id || normText(c.word) === normText(entry.word))) return state;
  return {
    ...state,
    profile: { ...state.profile, vocabCards: [...cards, buildWordCard(entry, today)].slice(-300) },
  };
}

/* ------------------------------------------------------------------ */
/* Cours : recommandation selon les erreurs, exercices, progression     */
/* ------------------------------------------------------------------ */

export function recommendLessons(errors = [], courseProgress = {}, lessons = [], limit = 2) {
  const live = errors.filter((e) => e.status === "active" || e.status === "to_verify_live");
  const scored = lessons.map((lesson) => {
    let score = 0;
    let matches = 0;
    live.forEach((e) => {
      const hay = `${e.ruleKey || ""} ${e.faultyText || ""} ${e.correctText || ""}`.toLowerCase();
      const byKeyword = (lesson.keywords || []).some((k) => hay.includes(k));
      const byCategory = (lesson.categories || []).includes(e.category);
      if (byKeyword || byCategory) {
        matches++;
        score += 1 + (e.recurrenceCount || 0) * 2 + (byKeyword ? 3 : 0);
      }
    });
    const prog = courseProgress[lesson.id];
    if (!prog) score += 0.5;
    else if ((prog.bestPct || 0) >= 80) score *= 0.3;
    return { lesson, score, matches };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => ({
      lesson: s.lesson,
      score: s.score,
      reason:
        s.matches > 0
          ? `${s.matches} point${s.matches > 1 ? "s" : ""} à consolider lié${s.matches > 1 ? "s" : ""} à cette leçon`
          : "Pas encore étudiée",
    }));
}

export function shuffleExercise(ex, rng = Math.random) {
  const order = ex.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...ex,
    options: order.map((i) => ex.options[i]),
    answer: order.indexOf(ex.answer),
  };
}

export function updateCourseProgress(progress = {}, lessonId, pct, today = toLocalISO()) {
  const prev = progress[lessonId] || { attempts: 0, bestPct: 0 };
  return {
    ...progress,
    [lessonId]: {
      attempts: (prev.attempts || 0) + 1,
      bestPct: Math.max(prev.bestPct || 0, pct),
      lastPct: pct,
      lastDate: today,
    },
  };
}

export function recordListening(listening = {}, score, today = toLocalISO()) {
  const recent = [...(listening.recent || []), { date: today, score: Math.round(score * 100) }].slice(-30);
  return {
    attempts: (listening.attempts || 0) + 1,
    scoreSum: (listening.scoreSum || 0) + score,
    recent,
  };
}


/* ------------------------------------------------------------------ */
/* Compétences : huit dimensions, test de départ, évolution             */
/* ------------------------------------------------------------------ */

export const SKILLS = [
  { key: "construction", label: "Construction", hint: "Phrases construites sans chercher" },
  { key: "grammar", label: "Grammaire", hint: "Temps, auxiliaires, accords" },
  { key: "vocabulary", label: "Lexique", hint: "Étendue et précision des mots" },
  { key: "idiomatic", label: "Idiomatique", hint: "Expressions naturelles, collocations" },
  { key: "fluency", label: "Fluidité", hint: "Débit, hésitations, reprises" },
  { key: "reactivity", label: "Réactivité", hint: "Temps avant de répondre" },
  { key: "argumentation", label: "Argumentation", hint: "Opinion, nuance, exemple" },
  { key: "comprehension", label: "Compréhension", hint: "Réponses pertinentes à ce qui est dit" },
];
export const SKILL_KEYS = SKILLS.map((k) => k.key);
export const SKILL_KEYS_FROM_AI = SKILL_KEYS.filter((k) => k !== "reactivity");

const SKILL_VALUES = { A2: 0.25, "A2+": 0.35, B1: 0.45, "B1+": 0.6, B2: 0.75, "B2+": 0.85, C1: 0.95 };
export function skillValue(level) {
  return SKILL_VALUES[level] || 0;
}

// La réactivité se mesure, elle ne s'estime pas : délai moyen avant le premier mot.
export function reactivityLevel(avgLatencyMs) {
  if (typeof avgLatencyMs !== "number" || !Number.isFinite(avgLatencyMs)) return null;
  if (avgLatencyMs < 1000) return "B2";
  if (avgLatencyMs < 1600) return "B1+";
  if (avgLatencyMs < 2600) return "B1";
  if (avgLatencyMs < 4000) return "A2+";
  return "A2";
}

export function normalizeSkills(raw, avgLatencyMs = null) {
  if (!raw || typeof raw !== "object") return null;
  const out = {};
  let valid = 0;
  SKILL_KEYS_FROM_AI.forEach((k) => {
    const lvl = normalizeLevel(raw[k]);
    if (lvl && VALID_LEVELS.includes(lvl)) {
      out[k] = lvl;
      valid++;
    }
  });
  if (valid < SKILL_KEYS_FROM_AI.length - 1) return null;
  const fallback = out.fluency || "B1";
  SKILL_KEYS_FROM_AI.forEach((k) => {
    if (!out[k]) out[k] = fallback;
  });
  out.reactivity = reactivityLevel(avgLatencyMs) || out.fluency;
  return out;
}

export function normalizeSnapshot(raw) {
  if (!raw || typeof raw !== "object" || !isISO(raw.date)) return null;
  const level = normalizeLevel(raw.level);
  if (!level || !raw.skills || typeof raw.skills !== "object") return null;
  const skills = {};
  for (const k of SKILL_KEYS) {
    const lvl = normalizeLevel(raw.skills[k]);
    if (!lvl) return null;
    skills[k] = lvl;
  }
  return { date: raw.date, kind: raw.kind === "test" ? "test" : "session", level, skills, ...(raw.rigorous ? { rigorous: true } : {}) };
}

export function averageSkills(list) {
  if (!list.length) return null;
  const out = {};
  SKILL_KEYS.forEach((k) => {
    const avg = list.reduce((a, x) => a + VALID_LEVELS.indexOf(x.skills[k]), 0) / list.length;
    out[k] = VALID_LEVELS[Math.round(avg)];
  });
  return out;
}

// Ajoute un instantané. Le premier test devient le point de départ, jamais écrasé.
export function recordSkillSnapshot(profile, snapshot) {
  const snap = normalizeSnapshot(snapshot);
  if (!snap) return profile;
  const history = [...(profile.skillHistory || []), snap].slice(-60);
  let baseline = profile.baseline || (snap.kind === "test" ? snap : null);
  // Le premier bilan rigoureux remplace un ancien point de départ estimé à l'oral seulement.
  if (snap.rigorous && snap.kind === "test" && (!baseline || !baseline.rigorous)) baseline = snap;
  return { ...profile, skillHistory: history, baseline };
}

// Vue pour le radar : départ, état actuel (moyenne des trois derniers instantanés), écart par axe.
export function computeSkillView(profile) {
  const baseline = profile.baseline || null;
  const history = (profile.skillHistory || []).filter((h) => !baseline || h.date >= baseline.date);
  const recent = history.filter((h) => h !== baseline).slice(-3);
  const nowSkills = recent.length ? averageSkills(recent) : baseline ? baseline.skills : null;
  const rows = SKILLS.map((k) => {
    const b = baseline ? baseline.skills[k.key] : null;
    const n = nowSkills ? nowSkills[k.key] : null;
    const delta = b && n ? VALID_LEVELS.indexOf(n) - VALID_LEVELS.indexOf(b) : 0;
    return { ...k, from: b, to: n, delta };
  });
  return { baseline, now: nowSkills, rows, hasEvolution: Boolean(baseline && recent.length) };
}

export function daysSince(dateISO, today = toLocalISO()) {
  if (!isISO(dateISO)) return null;
  return Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${dateISO}T12:00:00Z`)) / 86400000);
}

/* ------------------------------------------------------------------ */
/* État par défaut, migration et validation                            */
/* ------------------------------------------------------------------ */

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
  goals: ["meetings", "interview", "presentations"],
  interests: ["Data et IA", "Automobile", "Management"],
  reminderTime: "08:30",
};

function starterToError(card, today) {
  return {
    ...card,
    context: "",
    successfulReviews: 0,
    recurrenceCount: 0,
    nextReview: today,
    firstSeen: today,
    lastSeen: today,
    status: "active",
  };
}

export function buildInitialState(today = toLocalISO()) {
  const state = {
    schema_version: SCHEMA_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    profile: {
      level: "B1",
      levelConfidence: "low",
      levelAssessments: [],
      totalSpokenMs: 0,
      totalActiveSec: 0,
      activeSecondsByDay: {},
      strengths: [],
      vocabCards: [],
      activityDates: [],
      courseProgress: {},
      listening: { attempts: 0, scoreSum: 0, recent: [] },
      baseline: null,
      skillHistory: [],
      learning: { vocabAdded: {}, dayLog: {} },
      diag: { draft: null, history: [] },
      pronunciation: [],
      fluencyRuns: [],
    },
    sessions: [],
    errors: STARTER_REFLEX_CARDS.map((c) => starterToError(c, today)),
  };
  state.profile.ability = initAbility(state.profile, today);
  return ensureWordCard(state, today);
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isNum = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0;
const isCount = (x) => typeof x === "number" && Number.isInteger(x) && x >= 0;
const isISO = (x) => typeof x === "string" && ISO_DATE_RE.test(x);

/* Séance dont l'analyse a échoué : on garde la transcription pour pouvoir la relancer. */
export function normalizePending(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.utterances) || !raw.utterances.length) return null;
  const utterances = raw.utterances
    .filter((u) => u && typeof u.transcript === "string" && u.transcript.trim())
    .slice(0, 60)
    .map((u) => ({ transcript: u.transcript.slice(0, 4000), latencyMs: isNum(u.latencyMs) ? u.latencyMs : null, durationMs: isNum(u.durationMs) ? u.durationMs : 0 }));
  if (!utterances.length || !raw.module || typeof raw.module !== "object") return null;
  return {
    sessionId: String(raw.sessionId || Date.now()),
    date: typeof raw.date === "string" ? raw.date : new Date().toISOString(),
    utterances,
    aiTurns: Array.isArray(raw.aiTurns) ? raw.aiTurns.filter((t) => typeof t === "string").slice(0, 60) : [],
    module: raw.module,
    targets: Array.isArray(raw.targets) ? raw.targets.slice(0, 10) : [],
    vocab: Array.isArray(raw.vocab) ? raw.vocab.slice(0, 10) : [],
    translation: Boolean(raw.translation),
    mode: typeof raw.mode === "string" ? raw.mode : null,
  };
}

function normalizeLearning(raw) {
  const out = { vocabAdded: {}, dayLog: {} };
  if (!raw || typeof raw !== "object") return out;
  if (raw.vocabAdded && typeof raw.vocabAdded === "object") {
    Object.keys(raw.vocabAdded).forEach((k) => {
      if (isISO(raw.vocabAdded[k])) out.vocabAdded[k] = raw.vocabAdded[k];
    });
  }
  if (raw.dayLog && typeof raw.dayLog === "object") {
    Object.keys(raw.dayLog)
      .filter(isISO)
      .sort()
      .slice(-60)
      .forEach((d) => {
        const e = raw.dayLog[d];
        if (e && typeof e === "object") out.dayLog[d] = { review: !!e.review, learn: !!e.learn, speak: !!e.speak, story: !!e.story, listen: !!e.listen, check: !!e.check };
      });
  }
  if (raw.dayStats && typeof raw.dayStats === "object") {
    out.dayStats = {};
    Object.keys(raw.dayStats)
      .filter(isISO)
      .sort()
      .slice(-60)
      .forEach((d) => {
        const e = raw.dayStats[d];
        if (!e || typeof e !== "object") return;
        const clean = {};
        Object.keys(e).forEach((k) => {
          if (isNum(e[k])) clean[k] = e[k];
        });
        out.dayStats[d] = clean;
      });
  }
  return out;
}

function normalizeDiag(raw) {
  const out = { draft: null, history: [] };
  if (!raw || typeof raw !== "object") return out;
  const d = raw.draft;
  if (d && typeof d === "object" && isISO(d.startedAt) && d.sections && typeof d.sections === "object") {
    out.draft = { startedAt: d.startedAt, sections: d.sections };
  }
  if (Array.isArray(raw.history)) {
    out.history = raw.history.filter((h) => h && isISO(h.date) && normalizeLevel(h.level) && h.skills && typeof h.skills === "object").slice(-20);
  }
  return out;
}

export function validateImportedState(raw, fallbackProfile, today = toLocalISO()) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Format JSON invalide : objet racine attendu.");
  }
  if (!Array.isArray(raw.sessions) || !Array.isArray(raw.errors)) {
    throw new Error("Fichier invalide : les listes sessions et errors sont requises.");
  }

  const sessions = raw.sessions
    .filter((s) => s && typeof s === "object" && typeof s.date === "string" && !Number.isNaN(Date.parse(s.date)))
    .map((s, idx) => ({
      id: typeof s.id === "string" && s.id.trim() ? s.id.trim() : `imp_ses_${idx}`,
      date: s.date,
      mode: typeof s.mode === "string" ? s.mode : "work",
      objectiveId: typeof s.objectiveId === "string" ? MODULE_ID_MAP[s.objectiveId] || s.objectiveId : "",
      objectiveAchieved: Boolean(s.objectiveAchieved),
      spokenMs: isNum(s.spokenMs) ? s.spokenMs : 0,
      wordCount: isNum(s.wordCount) ? s.wordCount : 0,
      avgLatencyMs: isNum(s.avgLatencyMs) ? s.avgLatencyMs : null,
      errorCount: isNum(s.errorCount) ? s.errorCount : 0,
      pillars: s.pillars && typeof s.pillars === "object" ? s.pillars : null,
      analysisFailed: Boolean(s.analysisFailed),
      ...(s.metrics && typeof s.metrics === "object" ? { metrics: s.metrics } : {}),
      ...(Array.isArray(s.structureKeys) ? { structureKeys: s.structureKeys.filter((k) => typeof k === "string").slice(0, 3) } : {}),
      ...(Array.isArray(s.gapWords) ? { gapWords: s.gapWords.filter((k) => typeof k === "string").slice(0, 5) } : {}),
      ...(Array.isArray(s.priorities) ? { priorities: s.priorities.filter((k) => typeof k === "string").slice(0, 3) } : {}),
      ...(Array.isArray(s.strengths) ? { strengths: s.strengths.filter((k) => typeof k === "string").slice(0, 3) } : {}),
    }))
    .slice(-150);

  const errors = raw.errors
    .filter((e) => e && typeof e === "object" && typeof e.correctText === "string" && e.correctText.trim().length > 0 && typeof e.faultyText === "string")
    .map((e, idx) => {
      const cat = CATEGORY_KEYS.includes(e.category) ? e.category : "sentence_structure";
      return {
        id: typeof e.id === "string" && e.id.trim() ? e.id.trim() : `imp_err_${idx}`,
        ruleKey: normalizeRuleKey(e.ruleKey, cat, e.correctText),
        faultyText: e.faultyText.trim(),
        correctText: e.correctText.trim(),
        reformulationChallenge: typeof e.reformulationChallenge === "string" ? e.reformulationChallenge.trim() : "",
        context: typeof e.context === "string" ? e.context : "",
        category: cat,
        note: typeof e.note === "string" ? e.note.trim() : "",
        drillCueFr: typeof e.drillCueFr === "string" && e.drillCueFr.trim() ? e.drillCueFr.trim() : e.correctText.trim(),
        drillTargetEn: typeof e.drillTargetEn === "string" && e.drillTargetEn.trim() ? e.drillTargetEn.trim() : e.correctText.trim(),
        successfulReviews: isCount(e.successfulReviews) ? e.successfulReviews : 0,
        recurrenceCount: isCount(e.recurrenceCount) ? e.recurrenceCount : 0,
        nextReview: isISO(e.nextReview) ? e.nextReview : today,
        firstSeen: isISO(e.firstSeen) ? e.firstSeen : today,
        lastSeen: isISO(e.lastSeen) ? e.lastSeen : today,
        verifiedLiveAt: isISO(e.verifiedLiveAt) ? e.verifiedLiveAt : undefined,
        status: VALID_STATUSES.includes(e.status) ? e.status : "active",
      };
    });

  const p = raw.profile && typeof raw.profile === "object" ? raw.profile : {};
  const validLevel = normalizeLevel(p.level) || fallbackProfile.level || "B1";
  const validConfidence = ["low", "medium", "high"].includes(p.levelConfidence)
    ? p.levelConfidence
    : fallbackProfile.levelConfidence || "low";

  const vocabCards = Array.isArray(p.vocabCards)
    ? p.vocabCards
        .filter((v) => v && typeof v === "object" && typeof v.word === "string" && v.word.trim())
        .map((v, idx) => ({
          id: typeof v.id === "string" && v.id.trim() ? v.id.trim() : `imp_voc_${idx}`,
          word: v.word.trim(),
          meaningFr: typeof v.meaningFr === "string" ? v.meaningFr.trim() : typeof v.noteFr === "string" ? v.noteFr.trim() : "",
          exampleEn: typeof v.exampleEn === "string" && v.exampleEn.trim() ? v.exampleEn.trim() : v.word.trim(),
          drillCueFr:
            typeof v.drillCueFr === "string" && v.drillCueFr.trim()
              ? v.drillCueFr.trim()
              : typeof v.meaningFr === "string"
                ? v.meaningFr.trim()
                : v.word.trim(),
          context: typeof v.context === "string" ? v.context.trim() : "",
          domain: ["professional", "everyday", "idiomatic"].includes(v.domain) ? v.domain : "professional",
          successfulReviews: isCount(v.successfulReviews) ? v.successfulReviews : 0,
          recurrenceCount: isCount(v.recurrenceCount) ? v.recurrenceCount : 0,
          nextReview: isISO(v.nextReview) ? v.nextReview : today,
          firstSeen: isISO(v.firstSeen) ? v.firstSeen : today,
          verifiedLiveAt: isISO(v.verifiedLiveAt) ? v.verifiedLiveAt : undefined,
          status: VALID_STATUSES.includes(v.status) ? v.status : "active",
          ...(v.gap ? { gap: true } : {}),
        }))
        .slice(-300)
    : [];

  const sessionDates = sessions.map((s) => s.date.slice(0, 10));
  const rawActivity = Array.isArray(p.activityDates) ? p.activityDates.filter(isISO) : [];
  const activityDates = Array.from(new Set([...rawActivity, ...sessionDates])).sort().slice(-365);

  const activeSecondsByDay = {};
  if (p.activeSecondsByDay && typeof p.activeSecondsByDay === "object") {
    Object.keys(p.activeSecondsByDay)
      .filter((k) => isISO(k) && isNum(p.activeSecondsByDay[k]))
      .sort()
      .slice(-120)
      .forEach((k) => {
        activeSecondsByDay[k] = p.activeSecondsByDay[k];
      });
  }

  const courseProgress = {};
  if (p.courseProgress && typeof p.courseProgress === "object") {
    Object.keys(p.courseProgress).forEach((id) => {
      const c = p.courseProgress[id];
      if (c && typeof c === "object") {
        courseProgress[id] = {
          attempts: isCount(c.attempts) ? c.attempts : 0,
          bestPct: isNum(c.bestPct) ? Math.min(100, c.bestPct) : 0,
          lastPct: isNum(c.lastPct) ? Math.min(100, c.lastPct) : 0,
          lastDate: isISO(c.lastDate) ? c.lastDate : today,
        };
      }
    });
  }

  const l = p.listening && typeof p.listening === "object" ? p.listening : {};
  const listening = {
    attempts: isCount(l.attempts) ? l.attempts : 0,
    scoreSum: isNum(l.scoreSum) ? l.scoreSum : 0,
    recent: Array.isArray(l.recent)
      ? l.recent.filter((r) => r && isISO(r.date) && isNum(r.score)).slice(-30)
      : [],
  };

  const profile = {
    ...fallbackProfile,
    level: validLevel,
    levelConfidence: validConfidence,
    levelAssessments: Array.isArray(p.levelAssessments)
      ? p.levelAssessments.filter((a) => a && normalizeLevel(a.level) && typeof a.wordCount === "number").slice(-20)
      : fallbackProfile.levelAssessments || [],
    totalSpokenMs: isNum(p.totalSpokenMs) ? p.totalSpokenMs : fallbackProfile.totalSpokenMs || 0,
    totalActiveSec: isNum(p.totalActiveSec) ? p.totalActiveSec : 0,
    activeSecondsByDay,
    strengths: Array.isArray(p.strengths) ? p.strengths.filter((x) => typeof x === "string").slice(-12) : [],
    vocabCards,
    activityDates,
    courseProgress,
    listening,
    baseline: normalizeSnapshot(p.baseline),
    skillHistory: Array.isArray(p.skillHistory) ? p.skillHistory.map(normalizeSnapshot).filter(Boolean).slice(-60) : [],
    learning: normalizeLearning(p.learning),
    diag: normalizeDiag(p.diag),
    pronunciation: Array.isArray(p.pronunciation)
      ? p.pronunciation
          .filter((x) => x && isISO(x.date) && isNum(x.score))
          .slice(-60)
          .map((x) => ({ date: x.date, score: Math.max(0, Math.min(100, Math.round(x.score))), words: Array.isArray(x.words) ? x.words.filter((w) => typeof w === "string").slice(0, 4) : [] }))
      : [],
    ability: normalizeAbility(p.ability),
    fluencyRuns: Array.isArray(p.fluencyRuns)
      ? p.fluencyRuns
          .filter((x) => x && isISO(x.date) && Array.isArray(x.wpm))
          .slice(-30)
          .map((x) => ({ date: x.date, topic: String(x.topic || ""), wpm: x.wpm.map((v) => (isNum(v) ? v : null)).slice(0, 3), fillers: Array.isArray(x.fillers) ? x.fillers.map((v) => (isNum(v) ? v : null)).slice(0, 3) : [] }))
      : [],
  };

  return { profile, sessions, errors };
}

/*
  Migration : toute évolution du schéma s'ajoute ici, jamais en repartant d'un fichier neuf.
  v10, v11 : pas de schema_version fiable ou 11. Les modules et le temps d'activité n'existaient pas.
  v13 : huit compétences, test de départ, thème.
  v12 : modules renommés (MODULE_ID_MAP), cartes de départ fusionnées, suivi du temps et du cours ajoutés.
*/
export function migrateState(raw, today = toLocalISO()) {
  const base = buildInitialState(today);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;

  const coerced = {
    ...raw,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    errors: Array.isArray(raw.errors) ? raw.errors : [],
  };
  const validated = validateImportedState(coerced, base.profile, today);
  const fromVersion = Number(raw.schema_version) || 0;

  let errors = validated.errors;
  if (fromVersion < SCHEMA_VERSION || errors.length === 0) {
    const have = new Set(errors.map((e) => e.id));
    errors = [...errors, ...base.errors.filter((e) => !have.has(e.id))];
  }

  const settings = {
    ...base.settings,
    ...(raw.settings && typeof raw.settings === "object" ? raw.settings : {}),
  };
  // Les anciens modèles 2.x ne sont plus disponibles : bascule sur le modèle par défaut.
  if (/^gemini-2\./i.test(String(settings.model || ""))) settings.model = DEFAULT_SETTINGS.model;


  if (!validated.profile.ability) validated.profile.ability = initAbility(validated.profile, today);
  const merged = {
    schema_version: SCHEMA_VERSION,
    settings,
    profile: validated.profile,
    sessions: validated.sessions,
    errors,
    pendingAnalysis: normalizePending(raw.pendingAnalysis),
  };
  return ensureWordCard(merged, today);
}
