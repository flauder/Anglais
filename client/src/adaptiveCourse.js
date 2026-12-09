/* ------------------------------------------------------------------ */
/* Cours interactifs adaptatifs : calibrage du niveau suite au bilan,  */
/* priorités de parcours, construction hors-ligne et calcul du score.  */
/* Aucune dépendance React ni navigateur : fichier 100 % pur/testable. */
/* ------------------------------------------------------------------ */

import { challengeLevel, describeTheta, ensureAbility, levelIdx, LEVELS, overallTheta } from "./ability.js";
import { similarity } from "./pedagogy.js";

const VOCAB_LESSON_IDS = new Set(["les_faux_amis", "les_phrasal", "les_calques"]);

export function lessonDomain(lessonId) {
  return VOCAB_LESSON_IDS.has(lessonId) ? "vocabulary" : "grammar";
}

/* Calcule le niveau mesuré et la cible pédagogique (+1 cran, ou consolidé si récent < 60 %) pour une leçon. */
export function resolveLessonTarget(lesson, profile, today = "2026-12-09") {
  const domain = lessonDomain(lesson.id);
  const ab = ensureAbility(profile || {}, today).ability;
  const domTheta = ab.domains[domain] ? ab.domains[domain].theta : levelIdx(lesson.level || "B1");
  const spkTheta = ab.domains.speaking ? ab.domains.speaking.theta : domTheta;
  const blendTheta = Math.round((0.65 * domTheta + 0.35 * spkTheta) * 100) / 100;

  const prog = ((profile && profile.courseProgress) || {})[lesson.id];
  const recentSuccess = prog && prog.attempts > 0 ? (prog.lastPct || 0) / 100 : null;

  const measured = describeTheta(domTheta).level;
  const targetLevel = challengeLevel(blendTheta, recentSuccess);
  const overall = describeTheta(overallTheta(ab)).level;

  const diagHistory = (profile && profile.diag && profile.diag.history) || [];
  const lastDiag = diagHistory.length ? diagHistory[diagHistory.length - 1] : null;
  const fromDiagnostic = Boolean((profile && profile.baseline && profile.baseline.rigorous) || lastDiag);

  return {
    domain,
    measuredLevel: measured,
    overallLevel: overall,
    targetLevel,
    targetIdx: levelIdx(targetLevel),
    fromDiagnostic,
    consolidating: recentSuccess !== null && recentSuccess < 0.6,
  };
}

/* Explique clairement pourquoi une unité est recommandée ou déjà acquise suite au bilan. */
export function describeUnitDiagnosticFit(unit, { lastDiag = null, weakReason = null, acquired = false } = {}) {
  const topicLabels = {
    tense: "temps verbaux",
    perfect: "present perfect (for / since)",
    prep: "prépositions",
    modal: "modaux",
    cond: "conditionnels",
    passive: "passif",
    reported: "discours rapporté",
    relative: "propositions relatives",
    gerund: "formes en -ing",
    quantity: "articles et indénombrables",
    compar: "comparatifs",
    pattern: "structures réflexes",
    question: "questions",
    structure: "ordre des mots",
    falsefriend: "faux amis",
    phrasal: "verbes à particule",
  };

  if (lastDiag && lastDiag.weakTopics) {
    const hits = (unit.topics || [])
      .filter((t) => (lastDiag.weakTopics[t] || 0) > 0)
      .sort((a, b) => (lastDiag.weakTopics[b] || 0) - (lastDiag.weakTopics[a] || 0))
      .map((t) => topicLabels[t] || t);
    if (hits.length) {
      return {
        kind: "diag_priority",
        badge: "Priorité bilan",
        reason: `Ciblé suite à ton bilan (${hits.slice(0, 2).join(", ")})`,
      };
    }
  }
  if (weakReason) {
    return {
      kind: "weakness",
      badge: "À renforcer",
      reason: `Conseillé d'après tes séances : ${weakReason.toLowerCase()}`,
    };
  }
  if (acquired) {
    return {
      kind: "acquired",
      badge: "Acquis au bilan",
      reason: "Déjà au-dessous de ton niveau mesuré : ouvert si tu veux réviser",
    };
  }
  return null;
}

/* Atelier local de secours (sans clé Gemini ou hors-ligne) construit depuis les patterns de la leçon. */
export function buildFallbackWorkshop(lesson, targetLevel = "B1") {
  const patterns = (lesson && lesson.patterns) || [];
  const prompts = patterns.slice(0, 3).map((p, idx) => ({
    id: `${lesson.id}_fb_${idx}`,
    situationFr: p.noteFr || lesson.whyFr || "Contexte professionnel",
    cueFr: `Reformule correctement en anglais (évite « ${p.wrong.replace(/\.$/, "")} »).`,
    targetEn: p.right,
    acceptedEn: [p.right],
    focusNoteFr: p.noteFr || lesson.introFr,
  }));

  const firstRight = (patterns[0] && patterns[0].right) || "I will check the report today.";
  return {
    source: "local",
    targetLevel: LEVELS.includes(targetLevel) ? targetLevel : lesson.level || "B1",
    coachIntroFr: `Entraînement calibré niveau ${targetLevel} sur « ${lesson.title} ».`,
    nuanceFr: lesson.whyFr,
    prompts,
    roleplay: {
      contextFr: "Mise en situation rapide au travail : applique la structure de la leçon dans ta réponse.",
      coachQuestionEn: `Quick question before our meeting: how do you usually handle this with your team?`,
      hintFr: `Appuie-toi sur un modèle comme : « ${firstRight} »`,
      sampleAnswerEn: firstRight,
    },
  };
}

/* Évaluation locale tolérante d'une production orale ou écrite quand Gemini n'est pas disponible. */
export function evaluateProductionLocally(said, prompt) {
  const cleanSaid = String(said || "").trim();
  if (!cleanSaid) {
    return {
      passed: false,
      score: 0,
      betterEn: prompt.targetEn,
      feedbackFr: "Aucune réponse détectée. Réessaie en parlant distinctement ou par écrit.",
    };
  }
  const candidates = [prompt.targetEn, ...(Array.isArray(prompt.acceptedEn) ? prompt.acceptedEn : [])].filter(Boolean);
  const bestSim = candidates.reduce((best, ref) => Math.max(best, similarity(cleanSaid, ref)), 0);
  const score = Math.round(bestSim * 100);
  const passed = score >= 72;
  return {
    passed,
    score,
    betterEn: prompt.targetEn,
    feedbackFr: passed
      ? score >= 90
        ? "Structure exacte et naturelle."
        : "Sens et structure bien respectés. Compare avec la formulation cible."
      : `Pas tout à fait : retiens la tournure « ${prompt.targetEn} ». ${prompt.focusNoteFr || ""}`.trim(),
  };
}

/* Score global du cours en 4 étapes :
   - Repérage (quiz) : 35 %
   - Production active (phrases à produire) : 45 %
   - Mise en situation finale (réplique orale) : 20 % */
export function computeCourseScore({ quizPct = 0, productionScores = [], roleplayScore = null }) {
  const q = Math.max(0, Math.min(100, Number(quizPct) || 0));
  const prodAvg = productionScores.length
    ? productionScores.reduce((a, b) => a + Math.max(0, Math.min(100, Number(b) || 0)), 0) / productionScores.length
    : q;
  const rp = roleplayScore == null ? prodAvg : Math.max(0, Math.min(100, Number(roleplayScore) || 0));
  const total = Math.round(0.35 * q + 0.45 * prodAvg + 0.2 * rp);
  return {
    totalPct: total,
    quizPct: Math.round(q),
    productionPct: Math.round(prodAvg),
    roleplayPct: Math.round(rp),
    validated: total >= 80,
  };
}

/* État d'avancement du parcours d'intégration (clé Gemini + 4 parties du bilan). */
export function computeOnboardingStatus(state, today) {
  const hasApiKey = Boolean(state && state.settings && String(state.settings.apiKey || "").trim());
  const rigorous = Boolean(state && state.profile && state.profile.baseline && state.profile.baseline.rigorous);
  const draft = state && state.profile && state.profile.diag && state.profile.diag.draft;
  const have = draft && draft.sections ? Object.keys(draft.sections) : [];
  const parts = [
    { id: "grammar", label: "Grammaire", minutes: 4, requiresKey: false },
    { id: "vocabulary", label: "Vocabulaire", minutes: 4, requiresKey: false },
    { id: "listening", label: "Écoute", minutes: 4, requiresKey: false },
    { id: "speaking", label: "Oral avec le coach", minutes: 6, requiresKey: true },
  ].map((p) => ({ ...p, done: rigorous || have.includes(p.id) }));

  const doneParts = parts.filter((p) => p.done).length;
  const nextPart = parts.find((p) => !p.done) || null;
  const remainingMin = parts.filter((p) => !p.done).reduce((s, p) => s + p.minutes, 0);

  return {
    hasApiKey,
    rigorous,
    doneParts,
    totalParts: parts.length,
    parts,
    nextPart,
    remainingMin,
    startedAt: draft ? draft.startedAt : null,
  };
}
