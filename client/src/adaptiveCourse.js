/* ------------------------------------------------------------------ */
/* Cours interactifs adaptatifs : architecture pédagogique complète   */
/* des 17 leçons (formule visuelle, cas d'usage, repères pros,        */
/* exercices de construction), file de révision unique automatique    */
/* (zéro choix / zéro auto-jugement) et calibrage sur le bilan.       */
/* Aucune dépendance React ni navigateur : fichier 100 % pur/testable.*/
/* ------------------------------------------------------------------ */

import { challengeLevel, describeTheta, ensureAbility, levelIdx, LEVELS, overallTheta } from "./ability.js";
import { similarity } from "./pedagogy.js";

const VOCAB_LESSON_IDS = new Set(["les_faux_amis", "les_phrasal", "les_calques"]);

export function lessonDomain(lessonId) {
  return VOCAB_LESSON_IDS.has(lessonId) ? "vocabulary" : "grammar";
}

/* ------------------------------------------------------------------ */
/* Plans de cours structurants pour les 17 leçons                     */
/* ------------------------------------------------------------------ */

export const LESSON_BLUEPRINTS = {
  les_articles: {
    formula: ["Ø + nom général / indénombrable", "some / a piece of + indénombrable", "the + élément précis identifié"],
    pillars: [
      { label: "Indénombrables clés", rule: "information, advice, news, work, equipment, feedback : jamais de « a » ni de « -s ».", ex: "We received useful feedback." },
      { label: "Généralités", rule: "Pour parler d'un concept ou d'un secteur en général : aucun article (pas de « the »).", ex: "Data quality is critical in finance." },
      { label: "Cas précis", rule: "On met « the » uniquement quand l'interlocuteur sait exactement de quel élément on parle.", ex: "The feedback from Lyon was clear." },
    ],
    proTipFr: "En réunion, remplace systématiquement « an advice / an information » par « some advice / a quick piece of information ».",
    anchors: ["some information", "useful feedback", "in finance"],
  },
  les_svo: {
    formula: ["Sujet", "Adverbe court (often/never)", "Verbe + Complément collés", "Manière · Lieu · Temps"],
    pillars: [
      { label: "Bloc Verbe + Complément", rule: "Rien ne s'intercale entre le verbe et son objet direct.", ex: "She explained the process clearly." },
      { label: "Fréquence avant le verbe", rule: "always, often, never, usually se placent juste avant le verbe (mais après be).", ex: "We often review the KPIs. / They are never late." },
      { label: "Le temps à la fin", rule: "yesterday, every week, this morning ferment la phrase (ou l'ouvrent pour insister).", ex: "I sent the report to the board yesterday." },
    ],
    proTipFr: "Dès que tu dis un verbe transitif (send, explain, review, check), colle immédiatement son complément avant d'ajouter quand ou comment.",
    anchors: ["explain the process clearly", "often have", "every week"],
  },
  les_want_to: {
    formula: ["Sujet + want / need / expect / ask", "Personne (me, you, him, the team)", "to + Base verbale"],
    pillars: [
      { label: "Zéro « that »", rule: "Le subjonctif français « que tu fasses » disparaît au profit de « you to do ».", ex: "I want you to lead this workshop." },
      { label: "Pronom complément", rule: "Après le verbe : me, him, her, us, them (jamais he, she, they).", ex: "I need him to validate the figures." },
      { label: "Sans personne : toujours « to »", rule: "want to, need to, expect to ne perdent jamais leur « to » à l'oral.", ex: "We want to understand the root cause." },
    ],
    proTipFr: "Pour adoucir une demande en réunion, remplace « I want you to » par « I'd like you to » : même mécanique grammaticale, registre plus diplomatique.",
    anchors: ["I'd like you to", "need the team to", "expect them to"],
  },
  les_think_depends: {
    formula: ["I think (that) + Sujet + Verbe", "It depends on + Nom / mot en WH-", "It depends on whether + Sujet + Verbe"],
    pillars: [
      { label: "Toujours un sujet", rule: "Après « For me » ou « I think that », il faut obligatoirement un sujet (it, this, we).", ex: "I think that it is too risky." },
      { label: "Depend ON (jamais of)", rule: "Suivi d'un nom ou de how / what / who + ordre affirmatif.", ex: "It depends on how fast we align." },
      { label: "On whether (jamais if)", rule: "Après une préposition (depend on), « si » (oui/non) se traduit par whether.", ex: "It depends on whether we have the budget." },
    ],
    proTipFr: "Ces trois amorces te donnent deux secondes de respiration pour construire la suite de ta phrase sans dire « euh ».",
    anchors: ["I think that it", "It depends on how", "It depends on whether"],
  },
  les_questions: {
    formula: ["Mot en WH- (Where / How long)", "Auxiliaire (do / does / did / have)", "Sujet", "Base verbale (ou participe)"],
    pillars: [
      { label: "Auxiliaire obligatoire", rule: "L'intonation seule ne suffit pas : do/does au présent, did au passé.", ex: "Where do you store the customer data?" },
      { label: "Base verbale nue", rule: "L'auxiliaire porte déjà la marque du temps : le verbe reste nu (pas de -s ni de -ed).", ex: "Did she confirm the deadline?" },
      { label: "Exception : Qui / Quoi sujet", rule: "Quand Who, What ou How many est le sujet même du verbe, pas de do/did.", ex: "Who owns this dashboard?" },
    ],
    proTipFr: "Mémorise les 3 départs réflexes de réunion : « What do you... ? », « How did we... ? », « How long have you... ? ».",
    anchors: ["What does this", "Did you check", "How long have you"],
  },
  les_modals: {
    formula: ["Sujet", "Modal (must / should / might / can)", "Base verbale SANS « to »"],
    pillars: [
      { label: "Jamais de « to » ni de « -s »", rule: "must call, should wait, might change (exception : have to / don't have to).", ex: "We should double-check the numbers." },
      { label: "Interdit vs Pas obligé", rule: "mustn't = interdiction stricte ; don't have to = pas nécessaire.", ex: "You don't have to attend the whole call." },
      { label: "Nuancer une hypothèse", rule: "Remplace « Maybe it is... » par « It might be... » ou « It could be... ».", ex: "It might be a migration issue." },
    ],
    proTipFr: "En anglais pro, « must » sonne très autoritaire : préfère « we need to » pour l'obligation et « we should » pour la recommandation.",
    anchors: ["we should", "don't have to", "it might be"],
  },
  les_calques: {
    formula: ["I agree with + personne", "explain / suggest + CHOSE + to + personne", "discuss / attend + OBJET direct"],
    pillars: [
      { label: "Agree est un verbe", rule: "I agree / I don't agree / Do you agree? — jamais « I am agree ».", ex: "I completely agree with your point." },
      { label: "Verbes à « to + personne »", rule: "explain, describe, suggest prennent l'objet d'abord, puis « to me / to them ».", ex: "Can you explain the workflow to us?" },
      { label: "Verbes sans préposition", rule: "discuss something (pas about), attend a meeting, answer a question.", ex: "We discussed the Q4 budget." },
    ],
    proTipFr: "Apprends chaque verbe avec sa préposition comme un seul mot indivisible : « responsible-for », « interested-in », « discuss-Ø ».",
    anchors: ["I agree with", "explain it to me", "discussed the budget"],
  },
  les_prepositions: {
    formula: ["on + jour / date précise", "in + mois / année / période", "at + heure précise · wait for / interested in"],
    pillars: [
      { label: "Repères de temps", rule: "on Monday, on 12 May · in March, in 2026 · at 2 pm (et Ø devant next/last : next week).", ex: "The launch is on Monday morning." },
      { label: "Blocs adjectif + préposition", rule: "interested IN, responsible FOR, afraid OF, good AT, aligned WITH.", ex: "She is in charge of data governance." },
      { label: "Blocs verbe + préposition", rule: "wait FOR someone, listen TO someone, focus ON a priority, rely ON data.", ex: "We are waiting for client sign-off." },
    ],
    proTipFr: "Devant « Monday morning » ou « next Friday », n'ajoute jamais « at the » ni « on next » : « on Monday morning », « next Friday ».",
    anchors: ["interested in", "responsible for", "waiting for"],
  },
  les_present_perfect: {
    formula: ["Lien présent : have/has + Participe + for (durée) / since (départ)", "Passé daté & clos : Prétérit + ago / in 2023 / yesterday"],
    pillars: [
      { label: "Action toujours en cours", rule: "« Depuis » en français = Present Perfect en anglais (jamais le présent simple).", ex: "I have led this team for three years." },
      { label: "For vs Since", rule: "for + quantité de temps (for six months) ; since + date ou événement (since January).", ex: "Sales have grown since we launched." },
      { label: "Rupture vers le Prétérit", rule: "Dès que le moment passé est fini (yesterday, two years ago, in March), prétérit obligatoire.", ex: "We rolled out the CRM two years ago." },
    ],
    proTipFr: "Le bon duo en entretien : pose l'événement au prétérit (« We launched in 2024 »), puis le bilan au present perfect (« Since then, we have cut delays by 30% »).",
    anchors: ["have been working for", "since January", "launched two years ago"],
  },
  les_comparison: {
    formula: ["Court-er / more Long + THAN", "(not) as + Adjectif + AS · the same AS", "The + comparatif..., the + comparatif..."],
    pillars: [
      { label: "Court vs Long", rule: "1 syllabe (et -y) → -er (cheaper, easier). 2+ syllabes → more (more reliable).", ex: "This vendor is more reliable than the first one." },
      { label: "Égalité & Identité", rule: "as fast as, not as costly as, et toujours « the same AS » (jamais than).", ex: "Results are the same as last quarter." },
      { label: "Double progression", rule: "« Plus..., plus... » = The + comparatif + S + V, the + comparatif + S + V.", ex: "The earlier we test, the fewer bugs we ship." },
    ],
    proTipFr: "Pour nuancer élégamment un comparatif en B2, ajoute « much », « slightly » ou « far » devant : « far more cost-effective than ».",
    anchors: ["far more reliable than", "the same as", "the sooner, the better"],
  },
  les_faux_amis: {
    formula: ["Actuellement = currently (actually = en fait)", "Assister à = attend (assist = aider)", "Préciser = specify · Formation = training"],
    pillars: [
      { label: "Temps : currently vs eventually", rule: "currently = en ce moment ; actually = en réalité ; eventually = à terme / finalement.", ex: "Currently, we manage 18 sites; eventually, we'll cover 30." },
      { label: "Réunion : attend vs assist", rule: "attend a meeting = y participer ; assist someone = l'aider.", ex: "I will attend the steering committee." },
      { label: "Qualité : sensitive vs sensible", rule: "sensitive = sensible/confidentiel (sensitive data) ; sensible = raisonnable.", ex: "That's a sensible decision for sensitive data." },
    ],
    proTipFr: "Quand un mot « transparent » te vient trop vite du français (formation, réaliser, prévoir, préciser), préfère le verbe anglo-saxon court (training, carry out, plan, clarify).",
    anchors: ["Currently, I lead", "attend the meeting", "sensitive data"],
  },
  les_passive: {
    formula: ["Objet mis en avant", "be conjugué (is / was / has been / will be)", "Participe passé (-ed / 3e colonne)"],
    pillars: [
      { label: "Mettre le résultat devant", rule: "Très utilisé dans les statuts projets quand l'auteur de l'action importe peu.", ex: "The dashboard is updated every night." },
      { label: "Temps du passif", rule: "was sent (fait passé), has been approved (bilan actuel), will be deployed (futur).", ex: "The budget has just been approved." },
      { label: "Personne en sujet", rule: "Jamais « It was said me » → « I was told / I was asked to... ».", ex: "I was asked to present the roadmap." },
    ],
    proTipFr: "Remplace le « On a fait... » français par un passif propre (« The issue has been fixed ») dans tes points d'avancement.",
    anchors: ["is updated daily", "has been approved", "I was told that"],
  },
  les_reported: {
    formula: ["He SAID (that) + S + V", "He TOLD + personne + (that) + S + V", "He ASKED + personne + if/WH- + Sujet + Verbe (sans inversion)"],
    pillars: [
      { label: "Say vs Tell", rule: "say ne prend jamais de personne directe ; tell exige une personne (told me, told the team).", ex: "She told me that the client agreed." },
      { label: "Concordance au passé", rule: "Après said/told/asked : is → was, will → would, can → could, have → had.", ex: "They said they would deliver by Friday." },
      { label: "Question rapportée = ordre normal", rule: "Plus d'auxiliaire do/did ni d'inversion : « He asked where I worked ».", ex: "He asked me whether the data was ready." },
    ],
    proTipFr: "Pour rapporter une consigne ou une demande d'action : « ask / tell + personne + TO + verbe » (« She asked us to postpone »).",
    anchors: ["told me that", "said they would", "asked if we were"],
  },
  les_concession: {
    formula: ["While / Although + Sujet + Verbe , Argument principal (SANS but)", "Despite + Nom / V-ing , Argument", "Phrase 1. However, Phrase 2."],
    pillars: [
      { label: "Un seul connecteur par phrase", rule: "Although ou While suffit : ajouter « but » dans la deuxième moitié est une faute.", ex: "While I see your point, we cannot delay." },
      { label: "Despite sans « of »", rule: "Despite + nom (Despite the cost) ou « In spite of + nom » — jamais les deux mélangés.", ex: "Despite the tight deadline, we delivered." },
      { label: "Ponctuation de However", rule: "However ouvre une nouvelle phrase (ou suit un point-virgule), suivi d'une virgule.", ex: "The tool is pricey. However, it saves two days a week." },
    ],
    proTipFr: "En négociation B2, abandonne « Yes, but... » au profit de « While I understand your concern, ... » : tu valides l'autre avant de tenir ta position.",
    anchors: ["While I understand", "Despite the delay", "However, it"],
  },
  les_phrasal: {
    formula: ["look into (examiner)", "carry out (mener)", "come up with (trouver)", "put off (reporter) · follow up on (relancer)"],
    pillars: [
      { label: "Analyser & Résoudre", rule: "look into an issue, figure out the cause, sort out a problem, come up with a plan.", ex: "We are looking into the root cause." },
      { label: "Exécuter & Déployer", rule: "carry out an audit, set up a workflow, roll out a feature, wrap up a meeting.", ex: "We carried out a full data audit." },
      { label: "Gérer le calendrier", rule: "put off a meeting (reporter), call off (annuler), follow up with someone.", ex: "We had to put off the release until Monday." },
    ],
    proTipFr: "Incorpore 1 verbe à particule par prise de parole à la place d'un verbe latin (ex. « look into » au lieu de « investigate ») : ton oral gagne immédiatement en naturel.",
    anchors: ["look into", "carry out", "come up with"],
  },
  les_relative: {
    formula: ["Personne + WHO + verbe", "Chose + THAT / WHICH", "Possession + WHOSE + nom · Virgules : « , who / which ..., » (jamais that)"],
    pillars: [
      { label: "Who vs Which / That", rule: "who uniquement pour les humains ; that ou which pour les objets, projets, entreprises.", ex: "The analyst who built this model left." },
      { label: "Whose = « dont » possessif", rule: "Fonctionne pour une personne ou un client : « whose + nom sans article ».", ex: "A client whose contract expires in May." },
      { label: "Information entre virgules", rule: "Quand la relative est une parenthèse entre virgules, « that » est interdit : utilise who ou which.", ex: "Our CRM, which started in May, is live." },
    ],
    proTipFr: "Quand le pronom est complément (« The report [that] I sent »), les anglophones l'omettent à l'oral : « The report I sent » est plus fluide.",
    anchors: ["the team who", "whose budget", ", which"],
  },
  les_conditionals: {
    formula: ["Réel : If + Présent , WILL + base", "Hypothèse actuelle : If + Prétérit (were) , WOULD / COULD + base", "Passé irréel : If + HAD + participe , WOULD HAVE + participe"],
    pillars: [
      { label: "Zéro would / will après IF", rule: "La proposition en « if » prend un temps simple (présent, prétérit ou had + pp), jamais will/would.", ex: "If we delayed Q4, we would lose momentum." },
      { label: "Peser un scénario actuel (2e)", rule: "If + prétérit (et « were » pour tous les sujets à l'oral soigné) → would / could + verbe.", ex: "If the data were clean, we could automate this." },
      { label: "Analyser le passé (3e)", rule: "If + had + participe → would have + participe pour tirer le bilan d'une décision passée.", ex: "If we had tested earlier, we would have avoided the bug." },
    ],
    proTipFr: "Pour proposer élégamment une piste en réunion : « If we went with option B, we could cut costs without risking quality. »",
    anchors: ["If we delayed, we would", "If I were you", "If we had known, we would have"],
  },
};

/* Retourne le plan structuré d'une leçon (avec repli générique propre si une future leçon n'est pas listée). */
export function getLessonBlueprint(lesson) {
  if (lesson && LESSON_BLUEPRINTS[lesson.id]) return LESSON_BLUEPRINTS[lesson.id];
  const pats = (lesson && lesson.patterns) || [];
  return {
    formula: pats.slice(0, 2).map((p) => p.right),
    pillars: pats.slice(0, 3).map((p, idx) => ({
      label: `Règle ${idx + 1}`,
      rule: p.noteFr || (lesson && lesson.introFr) || "",
      ex: p.right,
    })),
    proTipFr: (lesson && lesson.whyFr) || "",
    anchors: pats.slice(0, 3).map((p) => p.right),
  };
}

/* Génère un exercice actif de construction de phrase par briques (jamais un simple QCM A/B). */
export function buildSentenceBuilderItems(lesson) {
  const pats = (lesson && lesson.patterns) || [];
  return pats.slice(0, 2).map((p, idx) => {
    const cleanRight = p.right.replace(/[.?!]+$/, "").trim();
    const cleanWrong = p.wrong.replace(/[.?!]+$/, "").trim();
    const rightWords = cleanRight.split(/\s+/);
    // Ajoute 1 mot piège issu de la phrase fautive (calque français) s'il n'est pas dans la bonne phrase
    const rightSet = new Set(rightWords.map((w) => w.toLowerCase()));
    const trap = cleanWrong
      .split(/\s+/)
      .find((w) => w.length >= 2 && !rightSet.has(w.toLowerCase()));

    // Découpe en 5 à 7 briques lisibles pour rester ergonomique sur mobile
    const chunks = [];
    const targetChunks = Math.min(6, Math.max(4, rightWords.length));
    const size = Math.max(1, Math.ceil(rightWords.length / targetChunks));
    for (let i = 0; i < rightWords.length; i += size) {
      chunks.push(rightWords.slice(i, i + size).join(" "));
    }

    const allTiles = trap ? [...chunks, trap] : [...chunks];
    // Mélange déterministe (basé sur le texte) pour que les tests et l'UI soient stables
    const tiles = allTiles
      .map((text, k) => ({ id: `t_${idx}_${k}`, text, isTrap: text === trap && k === allTiles.length - 1 }))
      .sort((a, b) => {
        const ha = (a.text.charCodeAt(0) * 31 + a.id.charCodeAt(a.id.length - 1) * 17) % 97;
        const hb = (b.text.charCodeAt(0) * 31 + b.id.charCodeAt(b.id.length - 1) * 17) % 97;
        return ha - hb || a.id.localeCompare(b.id);
      });

    return {
      id: `${lesson.id}_bld_${idx}`,
      wrongHint: p.wrong,
      noteFr: p.noteFr,
      expectedChunks: chunks,
      targetSentence: p.right,
      trapWord: trap || null,
      tiles,
    };
  });
}

/* ------------------------------------------------------------------ */
/* File de révision unifiée & automatique (zéro choix / zéro filtre)   */
/* ------------------------------------------------------------------ */

/* Construit la séance de révision unique du jour en ordonnant automatiquement :
   1. Erreurs récurrentes dues aujourd'hui
   2. Mots ayant manqué en conversation (gaps) dus aujourd'hui
   3. Autres structures et expressions dues aujourd'hui
   Aucun onglet ni filtre à choisir : l'utilisateur lance et suit la file. */
export function buildUnifiedReviewQueue(state, today, maxCards = 12) {
  const errors = ((state && state.errors) || [])
    .filter((e) => e.status === "active" && e.nextReview <= today)
    .map((e) => ({
      queueId: `err:${e.id}`,
      kind: "grammar",
      cardId: e.id,
      priority: 10 + (e.recurrenceCount || 0) * 4 - (e.successfulReviews || 0),
      kicker: "Structure à automatiser",
      cueFr: (e.successfulReviews || 0) >= 2 && e.reformulationChallenge ? e.reformulationChallenge : e.drillCueFr,
      targetEn: e.drillTargetEn || e.correctText,
      avoidEn: e.faultyText || "",
      noteFr: e.note || "",
      step: e.successfulReviews || 0,
      raw: e,
    }));

  const vocabs = (((state && state.profile && state.profile.vocabCards) || []))
    .filter((v) => v.status === "active" && v.nextReview <= today)
    .map((v) => ({
      queueId: `voc:${v.id}`,
      kind: "vocab",
      cardId: v.id,
      priority: (v.gap ? 12 : 7) + (v.recurrenceCount || 0) * 3 - (v.successfulReviews || 0),
      kicker: v.gap ? "Mot qui t'a manqué à l'oral" : "Expression à activer",
      cueFr: v.drillCueFr || v.meaningFr,
      meaningFr: v.meaningFr,
      targetEn: v.exampleEn && v.exampleEn.length > v.word.length + 4 ? v.exampleEn : v.word,
      keyWord: v.word,
      noteFr: v.exampleEn ? `Phrase modèle : ${v.exampleEn}` : "",
      step: v.successfulReviews || 0,
      raw: v,
    }));

  // Alterne intelligemment structures et vocabulaire après tri par priorité
  const sorted = [...errors, ...vocabs].sort((a, b) => b.priority - a.priority);
  return sorted.slice(0, maxCards);
}

/* Évalue automatiquement une carte de révision (sans demander à l'utilisateur de s'auto-noter). */
export function gradeReviewAnswer(said, item) {
  const clean = String(said || "").trim();
  if (!clean) {
    return {
      passed: false,
      score: 0,
      feedbackFr: "Aucune réponse captée : écoute la cible puis passe à la suite, elle reviendra demain.",
    };
  }
  const simFull = similarity(clean, item.targetEn);
  if (item.kind === "vocab" && item.keyWord) {
    const normClean = clean.toLowerCase().replace(/[^a-z0-9\s'-]/g, " ");
    const normKey = item.keyWord.toLowerCase().replace(/^to\s+/, "").trim();
    const hasKey = normKey.split(/\s+/).every((tok) => normClean.includes(tok));
    const simKey = similarity(clean, item.keyWord);
    const best = Math.max(simFull, simKey, hasKey ? 0.85 : 0);
    const pct = Math.round(best * 100);
    const passed = pct >= 78;
    return {
      passed,
      score: pct,
      feedbackFr: passed
        ? `Expression « ${item.keyWord} » bien placée.`
        : `Il fallait mobiliser « ${item.keyWord} » (${item.meaningFr || ""}). Elle reviendra demain.`,
    };
  }

  const pct = Math.round(simFull * 100);
  const passed = pct >= 78;
  return {
    passed,
    score: pct,
    feedbackFr: passed
      ? pct >= 92
        ? "Automatique et exact : intervalle de révision allongé."
        : "Structure validée : intervalle de révision allongé."
      : "Pas encore automatique : cette carte est reprogrammée pour demain.",
  };
}

/* ------------------------------------------------------------------ */
/* Calibrage adaptatif sur le bilan & hors-ligne                       */
/* ------------------------------------------------------------------ */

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

export function buildFallbackWorkshop(lesson, targetLevel = "B1") {
  const patterns = (lesson && lesson.patterns) || [];
  const bp = getLessonBlueprint(lesson);
  const prompts = patterns.slice(0, 3).map((p, idx) => ({
    id: `${lesson.id}_fb_${idx}`,
    situationFr: p.noteFr || lesson.whyFr || "Contexte professionnel",
    cueFr: `Exprime cette idée sans calque (évite « ${p.wrong.replace(/\.$/, "")} »).`,
    targetEn: p.right,
    acceptedEn: [p.right],
    focusNoteFr: p.noteFr || lesson.introFr,
  }));

  const firstRight = (patterns[0] && patterns[0].right) || "I will check the report today.";
  return {
    source: "local",
    targetLevel: LEVELS.includes(targetLevel) ? targetLevel : lesson.level || "B1",
    coachIntroFr: `Entraînement calibré niveau ${targetLevel} sur « ${lesson.title} ».`,
    nuanceFr: bp.proTipFr || lesson.whyFr,
    prompts,
    roleplay: {
      contextFr: "Mise en situation rapide en réunion : place la structure de la leçon dans ta réponse.",
      coachQuestionEn: "Quick check before we start: how do you usually handle this with your team?",
      hintFr: `Appuie-toi sur : ${bp.anchors.slice(0, 2).join(" · ")}`,
      sampleAnswerEn: firstRight,
    },
  };
}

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

/* Score global du cours structuré en 4 étapes :
   - Atelier construction & repérage : 35 %
   - Production orale guidée au niveau cible : 45 %
   - Mise en situation spontanée : 20 % */
export function computeCourseScore({ quizPct = 0, builderPct = null, productionScores = [], roleplayScore = null }) {
  const q = Math.max(0, Math.min(100, Number(quizPct) || 0));
  const b = builderPct == null ? q : Math.max(0, Math.min(100, Number(builderPct) || 0));
  const drillFoundation = Math.round(0.5 * b + 0.5 * q);
  const prodAvg = productionScores.length
    ? productionScores.reduce((a, v) => a + Math.max(0, Math.min(100, Number(v) || 0)), 0) / productionScores.length
    : drillFoundation;
  const rp = roleplayScore == null ? prodAvg : Math.max(0, Math.min(100, Number(roleplayScore) || 0));
  const total = Math.round(0.35 * drillFoundation + 0.45 * prodAvg + 0.2 * rp);
  return {
    totalPct: total,
    foundationPct: drillFoundation,
    quizPct: Math.round(q),
    productionPct: Math.round(prodAvg),
    roleplayPct: Math.round(rp),
    validated: total >= 80,
  };
}

export function computeOnboardingStatus(state) {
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
