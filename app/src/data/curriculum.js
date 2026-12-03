/* Curriculum, personas, thèmes, catégories d'erreurs et grille CECRL. */

export const SCHEMA_VERSION = 14;
export const SRS_INTERVALS = [1, 3, 7, 16];
export const DEFAULT_TARGET_LEVEL = "B2";

export const CATEGORIES = {
  reflex_pattern: "Structure réflexe",
  french_transfer: "Calque du français",
  tense_aspect: "Temps et aspect",
  article_determiner: "Article et déterminant",
  preposition: "Préposition",
  lexical_choice: "Choix lexical",
  register: "Registre et nuance",
  sentence_structure: "Structure de phrase"
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);
export const CEFR_LEVELS = ["A2", "A2+", "B1", "B1+", "B2", "B2+", "C1"];
export const ERROR_STATUSES = ["active", "to_verify_live", "extinct"];
export const PILLAR_TIERS = ["fragile", "developing", "solid", "mastered"];
export const PILLAR_SCORE = { fragile: 1, developing: 2, solid: 3, mastered: 4 };

export const LEVEL_GATES = {
  "A2+": { minTier: "developing", minModules: 0 },
  B1: { minTier: "developing", minModules: 1 },
  "B1+": { minTier: "solid", minModules: 2 },
  B2: { minTier: "solid", minModules: 3 },
  "B2+": { minTier: "solid", minModules: 4 },
  C1: { minTier: "mastered", minModules: 5 }
};

export const SKILLS = [
  { key: "construction", label: "Construction" },
  { key: "grammar", label: "Grammaire" },
  { key: "vocabulary", label: "Vocabulaire" },
  { key: "idiomatic", label: "Idiomatique" },
  { key: "fluency", label: "Fluidité" },
  { key: "argumentation", label: "Argumentation" },
  { key: "comprehension", label: "Compréhension" },
  { key: "reactivity", label: "Réactivité" }
];

export const AI_SKILL_KEYS = [
  "construction",
  "grammar",
  "vocabulary",
  "idiomatic",
  "fluency",
  "argumentation",
  "comprehension"
];

export const ALL_SKILL_KEYS = SKILLS.map((s) => s.key);

export const SKILL_SCORE_MAP = {
  A2: 0.25,
  "A2+": 0.37,
  B1: 0.5,
  "B1+": 0.62,
  B2: 0.74,
  "B2+": 0.85,
  C1: 0.95
};

export const PERSONAS = [
  {
    id: "partner",
    label: "Partenaire exigeant",
    prompt: "You are a warm, intellectually curious and demanding English conversation partner. You push for clarity and concrete examples."
  },
  {
    id: "exec",
    label: "Dirigeant en réunion",
    prompt: "You are a senior executive in a fast-paced international company. You ask sharp follow-up questions about trade-offs, risks and decisions."
  },
  {
    id: "recruiter",
    label: "Recruteur senior",
    prompt: "You are an experienced international recruiter conducting a behavioural and strategic interview. You probe leadership impact and lessons learned."
  },
  {
    id: "negotiator",
    label: "Négociateur",
    prompt: "You are a sharp stakeholder pushing back politely on proposals. You test the user's ability to nuance, concede a point and defend a position under pressure."
  }
];

export const THEMES = [
  { id: "work", label: "Travail", brief: "his job, team, projects, data and transformation work" },
  { id: "meeting", label: "Réunion", brief: "a business meeting: status updates, disagreement, decisions, trade-offs" },
  { id: "interview", label: "Entretien", brief: "a job interview for a senior data and operations leadership role" },
  { id: "travel", label: "Voyage", brief: "travel: airports, hotels, directions, solving problems abroad" },
  { id: "daily", label: "Quotidien", brief: "everyday life: family, weekends, food, sport, small talk" },
  { id: "free", label: "Libre", brief: "anything he wants to talk about, let him lead" }
];

export const MODULES = [
  {
    id: "mod_reflex",
    level: "B1",
    prerequisites: [],
    title: "Structures réflexes",
    description: "Automatiser I want you to, I think that, It depends on, et éliminer les calques les plus fréquents du français.",
    criteria: "Phrases claires à l'ordre sujet-verbe-complément, emploi juste de want someone to, depend on et des prépositions courantes.",
    exampleExpected: "I think that it depends on how quickly we can align the team.",
    objectivePrompt: "Ask the user about concrete work situations, decisions and needs, so that he naturally has to say what he wants other people to do, give an opinion and explain what something depends on.",
    targetCategories: ["reflex_pattern", "french_transfer", "article_determiner"],
    requiredContexts: 2,
    minWordsPerSession: 50
  },
  {
    id: "mod_past_present",
    level: "B1",
    prerequisites: ["mod_reflex"],
    title: "Passé et durée",
    description: "Raconter un projet terminé au prétérit et relier le passé au présent avec le present perfect, for, since et ago.",
    criteria: "Distinction nette entre action terminée et situation toujours en cours, prépositions de temps maîtrisées.",
    exampleExpected: "We launched the tool two years ago, and we have been improving it since January.",
    objectivePrompt: "Ask about completed projects, career timeline and ongoing initiatives, how long things have been happening and what has changed recently.",
    targetCategories: ["tense_aspect", "preposition"],
    requiredContexts: 2,
    minWordsPerSession: 60
  },
  {
    id: "mod_opinions",
    level: "B1+",
    prerequisites: ["mod_past_present"],
    title: "Justifier et comparer",
    description: "Expliquer le pourquoi d'une décision en articulant causes, conséquences et comparaisons.",
    criteria: "Phrases articulées avec connecteurs logiques (whereas, despite, therefore) et choix lexical juste.",
    exampleExpected: "Although the first option was cheaper, we chose the second one because it scales better.",
    objectivePrompt: "Ask the user to compare options and justify past or upcoming decisions using clear logical connectors.",
    targetCategories: ["sentence_structure", "lexical_choice"],
    requiredContexts: 2,
    minWordsPerSession: 70
  },
  {
    id: "mod_tradeoffs",
    level: "B2",
    prerequisites: ["mod_opinions"],
    title: "Hypothèses, nuance et désaccord",
    description: "Formuler des hypothèses et exprimer un désaccord professionnel avec tact.",
    criteria: "Maîtrise des conditionnels et registre adapté à un contexte exigeant.",
    exampleExpected: "While I understand your point, if we delayed the launch, we would miss the Q4 window.",
    objectivePrompt: "Challenge the user with trade-offs, hypothetical scenarios (what if...) and polite disagreements to test conditional structures and register.",
    targetCategories: ["sentence_structure", "register"],
    requiredContexts: 3,
    minWordsPerSession: 80
  },
  {
    id: "mod_synthesis",
    level: "B2+",
    prerequisites: ["mod_tradeoffs"],
    title: "Synthèse et reformulation",
    description: "Résumer un problème complexe et reformuler sa pensée sous contrainte sans perdre en précision.",
    criteria: "Densité lexicale élevée, peu de répétitions et structures syntaxiques fluides.",
    exampleExpected: "To put it simply, the bottleneck is not computing power, it is data governance across teams.",
    objectivePrompt: "Present a complex operational dilemma and ask the user to synthesise the core issue and propose a nuanced strategy.",
    targetCategories: ["lexical_choice", "sentence_structure"],
    requiredContexts: 3,
    minWordsPerSession: 90
  },
  {
    id: "mod_c1",
    level: "C1",
    prerequisites: ["mod_synthesis"],
    title: "Négociation et précision idiomatique",
    description: "Argumenter, négocier et rebondir spontanément avec un registre idiomatique.",
    criteria: "Registre idiomatique naturel, nuance fine et aucune erreur récurrente sur l'échange.",
    exampleExpected: "Had we anticipated that shift earlier, we could have turned a constraint into an edge.",
    objectivePrompt: "Engage in a high-stakes negotiation or abstract debate, probing idiomatic precision, register shifts and spontaneous agility.",
    targetCategories: ["lexical_choice", "register"],
    requiredContexts: 3,
    minWordsPerSession: 100
  }
];

export const LEGACY_MODULE_MAP = {
  mod_a2_facts: "mod_reflex",
  mod_a2p_past_events: "mod_past_present",
  mod_b1_durations: "mod_past_present",
  mod_b1p_opinions: "mod_opinions",
  mod_b2_tradeoffs: "mod_tradeoffs",
  mod_b2p_synthesis: "mod_synthesis",
  mod_c1_idiomatic: "mod_c1"
};

export const PLACEMENT_TASKS = [
  {
    n: "I.",
    title: "Te présenter",
    hint: "Ton travail, ta journée type",
    prompt: "Please introduce yourself: who you are, what you do, and what a typical day looks like for you."
  },
  {
    n: "II.",
    title: "Raconter hier",
    hint: "Le passé, sans te préparer",
    prompt: "Tell me what you did yesterday, from the morning until the evening."
  },
  {
    n: "III.",
    title: "Donner ton avis",
    hint: "Défendre une idée, nuancer",
    prompt: "Do you think working from home is better than working in the office? Give your opinion and explain why."
  },
  {
    n: "IV.",
    title: "Imaginer une situation",
    hint: "Si tu devais choisir, que ferais-tu ?",
    prompt: "Imagine you could change one thing in your company tomorrow. What would you change, and what could go wrong?"
  }
];
