/* ------------------------------------------------------------------ */
/* Parcours : 11 unités en 4 étapes, du niveau A2+ au B2.              */
/* Chaque unité = leçons + exercices (80 % requis) + 6 mots à retenir  */
/* + une mission orale. Tout l'état est dérivé des sessions et des     */
/* scores déjà enregistrés : rien d'autre à stocker que le vocabulaire.*/
/* ------------------------------------------------------------------ */

import { LESSONS } from "./content.js";
import { LESSONS_V14 } from "./lessons2.js";
import { VALID_LEVELS } from "./pedagogy.js";

export const ALL_LESSONS = [...LESSONS, ...LESSONS_V14];
export const lessonById = (id) => ALL_LESSONS.find((l) => l.id === id) || null;

const W = (word, meaningFr, exampleEn, cueFr, domain = "professional") => ({ word, meaningFr, exampleEn, cueFr, domain });

export const STAGES = [
  { id: "s1", title: "Fondations", sub: "Phrases claires et réflexes" },
  { id: "s2", title: "Raconter", sub: "Passé, comparaison, transmission" },
  { id: "s3", title: "Nuancer", sub: "Verbes du travail, concession, précision" },
  { id: "s4", title: "Convaincre", sub: "Hypothèses et argumentation" },
];

export const UNITS = [
  {
    id: "u01",
    stage: "s1",
    level: "A2+",
    title: "Des phrases claires",
    goal: "Construire une phrase simple et juste, sans calque sur le français.",
    lessons: ["les_articles", "les_svo"],
    topics: ["quantity", "structure", "tense"],
    vocab: [
      W("to deal with", "gérer, s'occuper de", "I deal with customer requests every day.", "Je gère les demandes clients tous les jours.", "everyday"),
      W("on time", "à l'heure", "The report was delivered on time.", "Le rapport a été livré à l'heure.", "everyday"),
      W("to get back to", "revenir vers quelqu'un", "I will get back to you tomorrow.", "Je reviens vers vous demain.", "professional"),
      W("workload", "charge de travail", "Our workload has doubled this year.", "Notre charge de travail a doublé cette année.", "professional"),
      W("to run late", "avoir du retard", "I am running late, please start without me.", "J'ai du retard, commencez sans moi.", "everyday"),
      W("in charge of", "responsable de", "I am in charge of the CRM team.", "Je suis responsable de l'équipe CRM.", "professional"),
    ],
    mission: {
      title: "Ta journée de travail",
      brief: "Décris ton poste, ton équipe et une journée type, avec des phrases simples et correctes.",
      objectivePrompt: "Ask him to describe his job, his team and a typical day. Keep questions concrete and ask for details so that he must build complete subject-verb-object sentences.",
      criteria: "Phrases complètes, ordre sujet-verbe-complément, pas d'article en trop sur les noms indénombrables.",
      targetCategories: ["sentence_structure", "article_determiner"],
      exampleExpected: "I manage a team of eighteen people and we work on data and customer experience.",
    },
  },
  {
    id: "u02",
    stage: "s1",
    level: "B1",
    title: "Les structures réflexes",
    goal: "Automatiser I want you to, I think that, It depends on.",
    lessons: ["les_want_to", "les_think_depends"],
    topics: ["pattern", "gerund"],
    vocab: [
      W("to weigh in on", "donner son avis sur", "I would like the sales team to weigh in on this.", "J'aimerais que l'équipe commerciale donne son avis.", "idiomatic"),
      W("to figure out", "trouver, comprendre", "We need to figure out the root cause.", "Nous devons trouver la cause racine.", "everyday"),
      W("priority", "priorité", "Customer satisfaction is our top priority.", "La satisfaction client est notre priorité absolue."),
      W("to agree on", "se mettre d'accord sur", "We agreed on a new deadline.", "Nous nous sommes mis d'accord sur un nouveau délai."),
      W("as far as I know", "à ma connaissance", "As far as I know, the data is ready.", "À ma connaissance, les données sont prêtes.", "idiomatic"),
      W("to make sure", "s'assurer que", "I will make sure the file is sent today.", "Je m'assure que le fichier part aujourd'hui."),
    ],
    mission: {
      title: "Demander et décider",
      brief: "Dis ce que tu veux que les autres fassent, donne ton avis et explique de quoi cela dépend.",
      objectivePrompt: "Create concrete work situations where he must say what he wants others to do, give an opinion and explain what something depends on.",
      criteria: "want someone to, I think that et depend on utilisés correctement, sans that après want.",
      targetCategories: ["reflex_pattern", "french_transfer"],
      exampleExpected: "I want the team to send me the report, and it depends on how quickly we can align.",
    },
  },
  {
    id: "u03",
    stage: "s1",
    level: "B1",
    title: "Questions et modaux",
    goal: "Poser une question juste et nuancer avec should, must, might.",
    lessons: ["les_questions", "les_modals"],
    topics: ["question", "modal"],
    vocab: [
      W("to check in", "prendre des nouvelles, faire le point", "Let me check in with the team.", "Je vais faire le point avec l'équipe.", "professional"),
      W("to follow up", "relancer, assurer le suivi", "I will follow up next week.", "Je relancerai la semaine prochaine."),
      W("to clarify", "clarifier", "Could you clarify what you mean?", "Pouvez-vous clarifier ce que vous voulez dire ?"),
      W("heads-up", "avertissement amical", "Thanks for the heads-up.", "Merci pour l'info en avance.", "idiomatic"),
      W("available", "disponible", "Are you available on Thursday?", "Êtes-vous disponible jeudi ?", "everyday"),
      W("to double-check", "revérifier", "I will double-check the numbers.", "Je revérifie les chiffres."),
    ],
    mission: {
      title: "Poser les bonnes questions",
      brief: "Mène une courte réunion : pose des questions, demande des précisions et donne des conseils.",
      objectivePrompt: "Play a colleague in a short meeting. Make him ask several questions with do, does and did, and give advice with should and might.",
      criteria: "Questions correctes avec do/does/did, modaux suivis du verbe sans to.",
      targetCategories: ["sentence_structure", "register"],
      exampleExpected: "Did you check the numbers? I think we should ask the client what they need.",
    },
  },
  {
    id: "u04",
    stage: "s1",
    level: "B1",
    title: "Zéro calque",
    goal: "Éliminer les prépositions et tournures copiées du français.",
    lessons: ["les_calques", "les_prepositions"],
    topics: ["prep", "falsefriend"],
    vocab: [
      W("to attend", "assister à", "I will attend the meeting on Monday.", "J'assisterai à la réunion lundi.", "falsefriend"),
      W("actually", "en fait", "Actually, the deadline is next week.", "En fait, la date limite est la semaine prochaine.", "falsefriend"),
      W("eventually", "finalement, à terme", "Eventually, we solved the problem.", "Finalement, nous avons résolu le problème.", "falsefriend"),
      W("to be interested in", "s'intéresser à", "I am interested in this opportunity.", "Cette opportunité m'intéresse.", "everyday"),
      W("to be responsible for", "être responsable de", "She is responsible for the budget.", "Elle est responsable du budget."),
      W("to apply for", "postuler à", "I applied for a position in Paris.", "J'ai postulé pour un poste à Paris.", "everyday"),
    ],
    mission: {
      title: "Parler de ton parcours",
      brief: "Raconte ton parcours et ce qui t'intéresse, en évitant les faux amis et les prépositions françaises.",
      objectivePrompt: "Ask about his career path, what interests him and what he is responsible for, so that he must use correct prepositions and avoid French false friends.",
      criteria: "Prépositions correctes (interested in, responsible for), aucun faux ami grave.",
      targetCategories: ["french_transfer", "preposition"],
      exampleExpected: "I am responsible for data and I am interested in AI projects.",
    },
  },
  {
    id: "u05",
    stage: "s2",
    level: "B1",
    title: "Passé et durée",
    goal: "Raconter un projet terminé et relier le passé au présent.",
    lessons: ["les_present_perfect"],
    topics: ["perfect", "tense"],
    vocab: [
      W("to launch", "lancer", "We launched the tool in March.", "Nous avons lancé l'outil en mars."),
      W("to roll out", "déployer", "We rolled out the new CRM last year.", "Nous avons déployé le nouveau CRM l'an dernier."),
      W("milestone", "jalon", "We reached an important milestone.", "Nous avons atteint un jalon important."),
      W("since then", "depuis", "Since then, sales have increased.", "Depuis, les ventes ont augmenté.", "everyday"),
      W("ahead of schedule", "en avance sur le calendrier", "The project is ahead of schedule.", "Le projet est en avance sur le calendrier."),
      W("behind schedule", "en retard sur le calendrier", "We are two weeks behind schedule.", "Nous avons deux semaines de retard."),
    ],
    mission: {
      title: "Un projet de A à Z",
      brief: "Raconte un projet que tu as mené : quand il a commencé, ce qui s'est passé, où il en est aujourd'hui.",
      objectivePrompt: "Ask him to tell the story of a project he has completed or is still running, with dates and durations, so that he must use past simple, present perfect, for and since.",
      criteria: "Distinction nette entre passé simple et present perfect, for et since corrects.",
      targetCategories: ["tense_aspect", "preposition"],
      exampleExpected: "We launched the tool two years ago, and we have been improving it since January.",
    },
  },
  {
    id: "u06",
    stage: "s2",
    level: "B1+",
    title: "Comparer et choisir",
    goal: "Comparer des options et éviter les faux amis du travail.",
    lessons: ["les_comparison", "les_faux_amis"],
    topics: ["compar", "falsefriend"],
    vocab: [
      W("pros and cons", "avantages et inconvénients", "Let's list the pros and cons.", "Listons les avantages et les inconvénients.", "idiomatic"),
      W("drawback", "inconvénient", "The main drawback is the cost.", "Le principal inconvénient est le coût."),
      W("to outperform", "surpasser", "The new tool outperforms the old one.", "Le nouvel outil surpasse l'ancien."),
      W("cost-effective", "rentable", "This is the most cost-effective option.", "C'est l'option la plus rentable."),
      W("compared to", "par rapport à", "Compared to last year, sales are up.", "Par rapport à l'an dernier, les ventes augmentent."),
      W("to opt for", "opter pour", "We opted for the cheaper supplier.", "Nous avons opté pour le fournisseur moins cher."),
    ],
    mission: {
      title: "Choisir entre deux options",
      brief: "Compare deux solutions, défends ton choix et réponds aux objections.",
      objectivePrompt: "Give him two options for a business decision and make him compare them, justify a choice and answer objections using comparatives.",
      criteria: "Comparatifs corrects (than, as ... as), choix justifié par au moins deux arguments.",
      targetCategories: ["sentence_structure", "lexical_choice"],
      exampleExpected: "Option A is cheaper than option B, but option B is more reliable, so I would choose B.",
    },
  },
  {
    id: "u07",
    stage: "s2",
    level: "B1+",
    title: "Transmettre et rapporter",
    goal: "Rapporter des propos et décrire des processus au passif.",
    lessons: ["les_reported", "les_passive"],
    topics: ["reported", "passive"],
    vocab: [
      W("to point out", "faire remarquer", "She pointed out that the data was incomplete.", "Elle a fait remarquer que les données étaient incomplètes."),
      W("to inform", "informer", "We will inform you as soon as possible.", "Nous vous informerons dès que possible."),
      W("to escalate", "remonter à la hiérarchie", "We had to escalate the issue.", "Nous avons dû remonter le problème."),
      W("to be in the loop", "être tenu au courant", "Please keep me in the loop.", "Gardez-moi dans la boucle.", "idiomatic"),
      W("to forward", "transférer", "I forwarded the email to the team.", "J'ai transféré le mail à l'équipe."),
      W("to confirm", "confirmer", "Can you confirm the date?", "Pouvez-vous confirmer la date ?"),
    ],
    mission: {
      title: "Faire un compte rendu",
      brief: "Rapporte ce qui s'est dit en réunion et explique comment un processus fonctionne.",
      objectivePrompt: "Ask him to report what was said in a recent meeting and to explain how a process works, so that he must use reported speech and the passive voice.",
      criteria: "said/told corrects, recul des temps, passif bien formé.",
      targetCategories: ["tense_aspect", "sentence_structure"],
      exampleExpected: "The manager told us that the report would be sent on Friday.",
    },
  },
  {
    id: "u08",
    stage: "s3",
    level: "B1+",
    title: "Les verbes du travail",
    goal: "Utiliser les verbes à particule que les anglophones emploient vraiment.",
    lessons: ["les_phrasal"],
    topics: ["phrasal", "work"],
    vocab: [
      W("to carry out", "mener, réaliser", "We carried out a survey.", "Nous avons mené une enquête."),
      W("to look into", "examiner, enquêter", "I will look into it.", "Je m'en occupe, je regarde."),
      W("to come up with", "trouver (une idée)", "She came up with a clever solution.", "Elle a trouvé une solution astucieuse."),
      W("to put off", "reporter", "We had to put off the launch.", "Nous avons dû reporter le lancement."),
      W("to sort out", "régler", "Let's sort out this issue today.", "Réglons ce problème aujourd'hui."),
      W("to set up", "mettre en place", "We set up a new process.", "Nous avons mis en place un nouveau processus."),
    ],
    mission: {
      title: "Un problème à résoudre",
      brief: "Décris un problème au travail et ce que tu fais pour le résoudre, avec des verbes à particule.",
      objectivePrompt: "Present a workplace problem and ask him what he did or would do about it, encouraging natural phrasal verbs.",
      criteria: "Au moins trois verbes à particule employés naturellement.",
      targetCategories: ["lexical_choice", "register"],
      exampleExpected: "We looked into the issue and came up with a plan to sort it out.",
    },
  },
  {
    id: "u09",
    stage: "s3",
    level: "B1+",
    title: "Nuancer et concéder",
    goal: "Exprimer un désaccord poli avec although, while, however.",
    lessons: ["les_concession"],
    topics: ["structure", "gerund"],
    vocab: [
      W("however", "cependant", "However, we still have a problem.", "Cependant, nous avons toujours un problème."),
      W("to be reluctant", "être réticent", "I am reluctant to change the plan.", "Je suis réticent à changer le plan."),
      W("fair point", "bon argument", "That's a fair point.", "C'est un bon argument.", "idiomatic"),
      W("to see it differently", "voir les choses autrement", "I see it differently.", "Je vois les choses autrement.", "idiomatic"),
      W("on the other hand", "d'un autre côté", "On the other hand, it is expensive.", "D'un autre côté, c'est cher.", "idiomatic"),
      W("to take into account", "prendre en compte", "We must take the risks into account.", "Nous devons prendre les risques en compte."),
    ],
    mission: {
      title: "Dire non avec élégance",
      brief: "Réponds à une proposition en nuançant, en concédant un point puis en défendant ta position.",
      objectivePrompt: "Make a proposal he partly disagrees with and push back politely, so that he must concede a point and defend his position with while, although and however.",
      criteria: "Concession puis position claire, connecteurs variés et corrects.",
      targetCategories: ["register", "sentence_structure"],
      exampleExpected: "Although I see your point, I would argue that we should wait.",
    },
  },
  {
    id: "u10",
    stage: "s3",
    level: "B2",
    title: "Préciser avec les relatives",
    goal: "Enchaîner des idées dans une même phrase avec who, which, whose.",
    lessons: ["les_relative"],
    topics: ["relative"],
    vocab: [
      W("stakeholder", "partie prenante", "We need to inform every stakeholder.", "Nous devons informer chaque partie prenante."),
      W("deliverable", "livrable", "The main deliverable is the dashboard.", "Le livrable principal est le tableau de bord."),
      W("to align", "aligner", "We need to align the teams.", "Nous devons aligner les équipes."),
      W("scope", "périmètre", "That is outside the scope of the project.", "C'est hors du périmètre du projet."),
      W("to prioritise", "prioriser", "We must prioritise the urgent tasks.", "Nous devons prioriser les tâches urgentes."),
      W("bottleneck", "goulot d'étranglement", "Validation is the main bottleneck.", "La validation est le principal goulot d'étranglement."),
    ],
    mission: {
      title: "Présenter ton équipe et tes projets",
      brief: "Présente ton équipe et ton projet principal avec des phrases riches, enchaînées avec des relatives.",
      objectivePrompt: "Ask him to present his team and his main project in detail, inviting longer sentences that connect ideas with who, which and whose.",
      criteria: "Relatives correctes (who, which, that, whose), phrases plus longues et fluides.",
      targetCategories: ["sentence_structure", "register"],
      exampleExpected: "I lead a team that works on data, which is used by every business unit.",
    },
  },
  {
    id: "u11",
    stage: "s4",
    level: "B2",
    title: "Hypothèses et arbitrages",
    goal: "Raisonner avec if, would et could, peser les risques.",
    lessons: ["les_conditionals"],
    topics: ["cond"],
    vocab: [
      W("trade-off", "compromis", "There is a trade-off between speed and quality.", "Il y a un compromis entre vitesse et qualité."),
      W("to mitigate", "atténuer", "We must mitigate the risk.", "Nous devons atténuer le risque."),
      W("worst-case scenario", "pire scénario", "In the worst-case scenario, we lose a week.", "Dans le pire des cas, nous perdons une semaine.", "idiomatic"),
      W("to rule out", "écarter", "We cannot rule out a delay.", "Nous ne pouvons pas écarter un retard."),
      W("contingency plan", "plan de secours", "We need a contingency plan.", "Il nous faut un plan de secours."),
      W("to hold off", "attendre, différer", "I would hold off on that decision.", "Je différerais cette décision.", "idiomatic"),
    ],
    mission: {
      title: "Décider sous incertitude",
      brief: "Une décision difficile : évalue les scénarios, les risques et tranche.",
      objectivePrompt: "Present a difficult decision with uncertain outcomes and make him weigh scenarios, risks and trade-offs using if, would and could, then decide.",
      criteria: "Conditionnels corrects, au moins deux scénarios comparés, décision argumentée.",
      targetCategories: ["tense_aspect", "register"],
      exampleExpected: "If we launched now, we could win the market, but we would risk quality issues.",
    },
  },
];

/* ------------------------------------------------------------------ */

const levelIdx = (l) => Math.max(0, VALID_LEVELS.indexOf(l));

export function lessonQuizDone(courseProgress, id) {
  const p = (courseProgress || {})[id];
  return Boolean(p && (p.bestPct || 0) >= 80);
}

export function unitProgress(unit, { courseProgress = {}, sessions = [], learning = {} } = {}) {
  const lessons = unit.lessons.map((id) => ({ id, pct: ((courseProgress[id] || {}).bestPct) || 0, done: lessonQuizDone(courseProgress, id) }));
  const vocabDone = Boolean(learning.vocabAdded && learning.vocabAdded[unit.id]);
  const missionSessions = sessions.filter((s) => s.objectiveId === unit.id && (s.wordCount || 0) >= 40);
  const missionDone = missionSessions.some((s) => s.objectiveAchieved === true);
  const steps = [...lessons.map((l) => l.done), vocabDone, missionDone];
  const done = steps.filter(Boolean).length;
  return {
    lessons,
    vocabDone,
    missionDone,
    missionTries: missionSessions.length,
    pct: Math.round((done / steps.length) * 100),
    exercisesDone: lessons.every((l) => l.done),
    validated: lessons.every((l) => l.done) && missionDone,
  };
}

/* État de chaque unité. measuredLevel : niveau global du dernier bilan (ou null). */
export function buildPath({ courseProgress, sessions, learning, measuredLevel = null, weakTopics = {}, boost = {} }) {
  const measuredIdx = measuredLevel ? levelIdx(measuredLevel) : -1;
  const rows = UNITS.map((u, i) => ({ unit: u, i, p: unitProgress(u, { courseProgress, sessions, learning }) }));
  rows.forEach((r, k) => {
    const prev = k === 0 ? null : rows[k - 1];
    const belowLevel = measuredIdx >= 0 && levelIdx(r.unit.level) <= measuredIdx - 1;
    r.available = k === 0 || prev.p.validated || belowLevel || r.p.pct > 0;
    r.acquired = belowLevel && !r.p.validated;
  });
  const open = rows.filter((r) => r.available && !r.p.validated);
  const score = (r) => r.unit.topics.reduce((a, t) => a + (weakTopics[t] || 0), 0) + (boost[r.unit.id] || 0) * 2;
  // Priorité : thèmes manqués au bilan, sans sauter une unité déjà commencée.
  // Une unité commencée reste prioritaire, sauf si une faiblesse forte en désigne une autre.
  const started = open.find((r) => r.p.pct > 0 && r.p.pct < 100);
  const best = [...open].sort((a, b) => score(b) - score(a) || a.i - b.i)[0];
  let current = started && (!best || score(best) - score(started) < 8) ? started : best || rows[rows.length - 1];
  return { rows, current };
}

/* Prochaine action concrète dans une unité. */
export function nextUnitAction(unit, p) {
  const lesson = p.lessons.find((l) => !l.done);
  if (lesson) return { type: "lesson", lessonId: lesson.id, label: `Leçon : ${lessonById(lesson.id).title}`, minutes: 6 };
  if (!p.vocabDone) return { type: "vocab", label: "Apprendre les 6 mots de l'unité", minutes: 3 };
  if (!p.missionDone) return { type: "mission", label: `Mission orale : ${unit.mission.title}`, minutes: 6 };
  return { type: "done", label: "Unité validée", minutes: 0 };
}

/* Module de session factice pour lancer la mission orale d'une unité. */
export function missionModule(unit) {
  return {
    id: unit.id,
    level: unit.level,
    title: unit.mission.title,
    description: unit.goal,
    criteria: unit.mission.criteria,
    exampleExpected: unit.mission.exampleExpected,
    objectivePrompt: unit.mission.objectivePrompt,
    targetCategories: unit.mission.targetCategories,
    requiredContexts: 1,
    minWordsPerSession: 40,
  };
}

/* ------------------------------------------------------------------ */
/* Plan du jour                                                         */
/* ------------------------------------------------------------------ */

export function markDay(profile, key, today) {
  const learning = profile.learning || { vocabAdded: {}, dayLog: {} };
  const log = { ...(learning.dayLog || {}) };
  log[today] = { ...(log[today] || {}), [key]: true };
  const dates = Object.keys(log).sort().slice(-60);
  const trimmed = {};
  dates.forEach((d) => (trimmed[d] = log[d]));
  return { ...profile, learning: { ...learning, dayLog: trimmed } };
}

/* Compteurs du jour (révisions, leçons, écoute) pour le bilan quotidien. */
export function bumpDay(profile, today, patch) {
  const learning = profile.learning || { vocabAdded: {}, dayLog: {} };
  const stats = { ...(learning.dayStats || {}) };
  const cur = { ...(stats[today] || {}) };
  Object.entries(patch).forEach(([k, v]) => {
    cur[k] = Math.round(((cur[k] || 0) + v) * 100) / 100;
  });
  stats[today] = cur;
  const dates = Object.keys(stats).sort().slice(-60);
  const trimmed = {};
  dates.forEach((d) => (trimmed[d] = stats[d]));
  return { ...profile, learning: { ...learning, dayStats: trimmed } };
}

export function buildDailyPlan({ dueCount, path, learning, today, hasBaseline, reason = null, hasWeakness = false, fluencyFocus = false, checkDue = false, priority = null }) {
  const log = ((learning || {}).dayLog || {})[today] || {};
  const cur = path.current;
  const action = nextUnitAction(cur.unit, cur.p);
  const steps = [];
  if (dueCount > 0) steps.push({ id: "review", title: "Réviser", detail: `${dueCount} carte${dueCount > 1 ? "s" : ""} : structures et mots qui t'ont manqué`, minutes: Math.min(5, Math.max(2, Math.ceil(dueCount / 3))), done: Boolean(log.review) });
  const why = reason ? ` · pour : ${reason.toLowerCase()}` : "";
  if (action.type === "lesson" || action.type === "vocab") steps.push({ id: "learn", title: cur.unit.title, detail: action.label + why, minutes: action.minutes, done: Boolean(log.learn), action });
  else steps.push({ id: "learn", title: cur.unit.title, detail: `Révision rapide des leçons de l'unité${why}`, minutes: 4, done: Boolean(log.learn), action: { type: "lesson", lessonId: cur.unit.lessons[0] } });
  steps.push({
    id: "speak",
    title: action.type === "mission" || action.type === "done" || fluencyFocus ? "Parler" : "Dialogue du jour",
    detail: action.type === "mission" || action.type === "done" ? `Mission : ${cur.unit.mission.title}` : fluencyFocus ? "Fluidité 3-2-1 : ton débit est ta priorité" : "Dialogue du jour : une vraie conversation à ton niveau",
    minutes: 6,
    done: Boolean(log.speak),
    action: { type: action.type === "mission" || action.type === "done" ? "mission" : fluencyFocus ? "fluency" : "free" },
  });
  steps.push({ id: "listen", title: "Écouter", detail: "Un texte à ton niveau, puis quatre questions", minutes: 5, done: Boolean(log.listen), action: { type: "listen" } });
  // Le domaine le plus faible passe en premier : c'est là que chaque minute rapporte le plus.
  const prioStep = { speaking: "speak", listening: "listen", grammar: "learn", vocabulary: "learn" }[priority];
  const core = steps.filter((x) => ["learn", "speak", "listen"].includes(x.id));
  const head = steps.filter((x) => !["learn", "speak", "listen"].includes(x.id));
  const ordered = prioStep ? [...core.filter((x) => x.id === prioStep), ...core.filter((x) => x.id !== prioStep)] : core;
  ordered.forEach((x) => {
    if (x.id === prioStep) x.priority = true;
  });
  steps.length = 0;
  steps.push(...head);
  if (checkDue && hasBaseline) steps.push({ id: "check", title: "Point hebdo", detail: "8 questions pour mesurer ta progression de la semaine", minutes: 4, done: Boolean(log.check), action: { type: "check" } });
  steps.push(...ordered);
  if (hasWeakness) steps.push({ id: "drills", title: "Atelier sur mesure", detail: "Six phrases qui travaillent tes faiblesses", minutes: 5, done: Boolean(log.story), optional: true, action: { type: "drills" } });
  const required = steps.filter((s) => !s.optional);
  const doneCount = required.filter((s) => s.done).length;
  return { steps, next: steps.find((s) => !s.done && !s.optional) || steps.find((s) => !s.done) || null, doneCount, total: required.length, hasBaseline };
}
