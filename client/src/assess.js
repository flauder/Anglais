/* ------------------------------------------------------------------ */
/* Moteur du bilan : test adaptatif (modèle à 3 paramètres simplifié), */
/* estimation du niveau avec marge d'erreur, fusion écrit / oral.      */
/* Fonctions pures, testables, sans dépendance à l'interface.          */
/* ------------------------------------------------------------------ */

import { VALID_LEVELS, SKILL_KEYS, recordSkillSnapshot } from "./pedagogy.js";

const GUESS = 0.25; // 4 propositions : une réponse au hasard est juste une fois sur quatre
const SLOPE = 1.15;
const PRIOR_MEAN = 2.5; // entre B1 et B1+ : point de départ raisonnable
const PRIOR_SD = 2;

export const MAX_ITEMS = 18;
export const MIN_ITEMS = 10;
export const TARGET_SE = 0.55;

export const levelIndex = (lvl) => Math.max(0, VALID_LEVELS.indexOf(lvl));
export const thetaToLevel = (theta) => VALID_LEVELS[Math.max(0, Math.min(VALID_LEVELS.length - 1, Math.round(theta)))];

export function probCorrect(theta, b) {
  return GUESS + (1 - GUESS) / (1 + Math.exp(-SLOPE * (theta - b)));
}

function itemInfo(theta, b) {
  const p = probCorrect(theta, b);
  const core = (p - GUESS) / (1 - GUESS);
  return SLOPE * SLOPE * ((1 - p) / p) * core * core;
}

/* responses : [{ b: difficulté (0..6), correct: bool }] */
export function estimateAbility(responses) {
  let best = PRIOR_MEAN;
  let bestLL = -Infinity;
  for (let t = -1; t <= 7.0001; t += 0.05) {
    let ll = -((t - PRIOR_MEAN) ** 2) / (2 * PRIOR_SD * PRIOR_SD);
    for (const r of responses) {
      const p = probCorrect(t, r.b);
      ll += Math.log(r.correct ? p : 1 - p);
    }
    if (ll > bestLL) {
      bestLL = ll;
      best = t;
    }
  }
  let info = 1 / (PRIOR_SD * PRIOR_SD);
  for (const r of responses) info += itemInfo(best, r.b);
  return { theta: Math.round(best * 100) / 100, se: Math.round((1 / Math.sqrt(info)) * 100) / 100 };
}

/* Choisit l'item non posé le plus informatif au niveau estimé (le plus proche en difficulté). */
export function pickNextItem(items, asked, theta, rng = Math.random) {
  const pool = items.filter((it) => !asked.includes(it.id));
  if (!pool.length) return null;
  let bestScore = -Infinity;
  let candidates = [];
  for (const it of pool) {
    const s = itemInfo(theta, levelIndex(it.lvl));
    if (s > bestScore + 1e-9) {
      bestScore = s;
      candidates = [it];
    } else if (Math.abs(s - bestScore) <= 1e-9) candidates.push(it);
  }
  return candidates[Math.floor(rng() * candidates.length)];
}

export function shouldStop(n, se, poolSize) {
  if (n >= Math.min(MAX_ITEMS, poolSize)) return true;
  return n >= MIN_ITEMS && se <= TARGET_SE;
}

export function reliabilityOf(se, n) {
  if (n < 6) return "faible";
  if (se <= 0.6) return "bonne";
  if (se <= 0.8) return "correcte";
  return "faible";
}

/* log : [{ id, lvl, topic, correct }] */
export function summarizeSection(log) {
  const responses = log.map((r) => ({ b: levelIndex(r.lvl), correct: r.correct }));
  const { theta, se } = estimateAbility(responses);
  const misses = {};
  log.forEach((r) => {
    if (!r.correct) misses[r.topic] = (misses[r.topic] || 0) + 1;
  });
  const margin = 1.28 * se;
  return {
    theta,
    se,
    level: thetaToLevel(theta),
    low: thetaToLevel(theta - margin),
    high: thetaToLevel(theta + margin),
    n: log.length,
    correct: log.filter((r) => r.correct).length,
    reliability: reliabilityOf(se, log.length),
    misses,
  };
}

export const SECTION_IDS = ["grammar", "vocabulary", "listening", "speaking"];

/* Brouillon du bilan : les quatre parties peuvent être faites à des moments différents (7 jours). */
export function getDraft(profile, today) {
  const d = profile.diag && profile.diag.draft;
  if (!d || !d.startedAt) return null;
  const ageDays = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${d.startedAt}T12:00:00Z`)) / 86400000);
  return ageDays > 7 ? null : d;
}

export function saveSection(profile, sectionId, summary, today) {
  const prev = getDraft(profile, today);
  const draft = prev || { startedAt: today, sections: {} };
  const diag = profile.diag || { draft: null, history: [] };
  return { ...profile, diag: { ...diag, draft: { ...draft, sections: { ...draft.sections, [sectionId]: summary } } } };
}

export function draftStatus(profile, today) {
  const d = getDraft(profile, today);
  const have = d ? SECTION_IDS.filter((id) => d.sections[id]) : [];
  return { draft: d, have, missing: SECTION_IDS.filter((id) => !have.includes(id)), complete: have.length === SECTION_IDS.length };
}

const clampIdx = (x) => Math.max(0, Math.min(VALID_LEVELS.length - 1, Math.round(x)));
const blend = (objLevel, spokenLevel, wObj) => VALID_LEVELS[clampIdx(levelIndex(objLevel) * wObj + levelIndex(spokenLevel) * (1 - wObj))];

/* Fusionne écrit / écoute et oral en huit compétences. */
export function combineSkills(sections) {
  const sp = sections.speaking;
  const skills = {};
  SKILL_KEYS.forEach((k) => {
    skills[k] = sp.skills[k];
  });
  skills.grammar = blend(sections.grammar.level, sp.skills.grammar, 0.5);
  skills.vocabulary = blend(sections.vocabulary.level, sp.skills.vocabulary, 0.5);
  skills.comprehension = blend(sections.listening.level, sp.skills.comprehension, 0.65);
  return skills;
}

export function overallLevel(skills) {
  const mean = SKILL_KEYS.reduce((a, k) => a + levelIndex(skills[k]), 0) / SKILL_KEYS.length;
  return VALID_LEVELS[clampIdx(mean)];
}

/* Produit le résultat du bilan et l'ajoute au profil (point de départ rigoureux si c'est le premier). */
export function finalizeDiagnostic(profile, today) {
  const status = draftStatus(profile, today);
  if (!status.complete) return { profile, result: null };
  const sections = status.draft.sections;
  const skills = combineSkills(sections);
  const level = overallLevel(skills);
  const weakTopics = {};
  ["grammar", "vocabulary"].forEach((id) => {
    Object.entries(sections[id].misses || {}).forEach(([t, c]) => {
      weakTopics[t] = (weakTopics[t] || 0) + c;
    });
  });
  const ranked = SKILL_KEYS.map((k) => ({ key: k, idx: levelIndex(skills[k]) })).sort((a, b) => a.idx - b.idx);
  const result = {
    date: today,
    level,
    skills,
    sections: {
      grammar: pick(sections.grammar),
      vocabulary: pick(sections.vocabulary),
      listening: pick(sections.listening),
      speaking: { level: sections.speaking.level, wordCount: sections.speaking.wordCount, avgLatencyMs: sections.speaking.avgLatencyMs },
    },
    weakTopics,
    weakest: ranked.slice(0, 3).map((r) => r.key),
    strongest: ranked.slice(-2).map((r) => r.key).reverse(),
  };
  const diag = profile.diag || { draft: null, history: [] };
  const withSnap = recordSkillSnapshot(profile, { date: today, kind: "test", level, skills, rigorous: true });
  const first = !(profile.baseline && profile.baseline.rigorous);
  const lowestSe = Math.max(sections.grammar.se, sections.vocabulary.se, sections.listening.se);
  const startIdx = Math.min(levelIndex(level), levelIndex("B2"));
  return {
    profile: {
      ...withSnap,
      level: first ? VALID_LEVELS[startIdx] : profile.level,
      levelConfidence: lowestSe <= 0.6 ? "medium" : "low",
      diag: { draft: null, history: [...(diag.history || []), result].slice(-20) },
    },
    result,
  };
}

function pick(s) {
  return { level: s.level, low: s.low, high: s.high, n: s.n, correct: s.correct, reliability: s.reliability, theta: s.theta, se: s.se };
}
