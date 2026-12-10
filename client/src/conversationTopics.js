/* ------------------------------------------------------------------ */
/* Thématiques de conversation adaptées au niveau réel de la personne  */
/* (A2/A2+, B1/B1+, B2/C1) + postures d'échange et génération infinie. */
/* Fichier pur et testable, sans dépendance React ni navigateur.       */
/* ------------------------------------------------------------------ */

import { challengeLevel, describeTheta, ensureAbility, levelIdx, overallTheta } from "./ability.js";

export const TOPIC_CATEGORIES = [
  { id: "work", label: "Travail & Équipe" },
  { id: "daily", label: "Quotidien & Loisirs" },
  { id: "travel", label: "Voyages & Situations" },
  { id: "tech", label: "IA, Tech & Auto" },
  { id: "debate", label: "Idées & Débats" },
];

export const CONVERSATION_STYLES = [
  {
    id: "friendly",
    label: "Discussion naturelle",
    descFr: "Échange fluide, rebonds curieux et relances bienveillantes",
    promptEn: "Act as a warm, genuinely curious native colleague or friend over coffee. Share a brief personal reaction or observation (1 sentence) before asking an open follow-up question.",
  },
  {
    id: "challenger",
    label: "Débat & challenge",
    descFr: "Te pousse à argumenter, nuancer et défendre ton point de vue",
    promptEn: "Act as a sharp, constructive conversation partner who plays devil's advocate politely. Acknowledge his point, offer a counter-angle or edge case, and ask how he would handle or justify it.",
  },
  {
    id: "realworld",
    label: "Situation concrète",
    descFr: "On résout un vrai cas pratique ou un imprévu ensemble",
    promptEn: "Put both of you inside the concrete real-life situation. React realistically to what he proposes, introduce small practical constraints, and move toward a concrete decision.",
  },
];

/* Paliers d'adaptation : chaque thématique appartient à une bande CEFR
   ('foundation' = A2/A2+, 'intermediate' = B1/B1+, 'advanced' = B2/B2+/C1)
   pour que le sujet lui-même corresponde au niveau de la personne. */
export function levelBand(level) {
  const idx = levelIdx(level || "B1");
  if (idx <= 1) return "foundation"; // A2, A2+
  if (idx <= 3) return "intermediate"; // B1, B1+
  return "advanced"; // B2, B2+, C1
}

export const BAND_META = {
  foundation: {
    label: "Concret & accessible (A2 – A2+)",
    coachGuidanceEn:
      "Keep your sentences clear, concrete and relatively short (12-18 words). Use everyday high-frequency vocabulary, speak about concrete facts, habits and immediate situations, and help him build confidence with complete sentences.",
  },
  intermediate: {
    label: "Expériences & explications (B1 – B1+)",
    coachGuidanceEn:
      "Speak naturally at a clear B1+/B2 pace. Push him to connect ideas (because, so, although, whereas), tell past experiences vs current situations, compare two options and give concrete examples.",
  },
  advanced: {
    label: "Nuances, stratégie & débat (B2 – C1)",
    coachGuidanceEn:
      "Speak like an educated native peer at B2+/C1: idiomatic expressions, nuanced trade-offs, hypotheticals and subtle objections. Push him for precision, structured arguments and spontaneous reformulation.",
  },
};

const T = (id, band, category, title, subtitleFr, briefEn, starterEn, vocab, structures) => ({
  id,
  band,
  category,
  title,
  subtitleFr,
  briefEn,
  starterEn,
  vocab,
  structures,
});

export const CONVERSATION_TOPICS = [
  /* ===================== PALIER A2 / A2+ (CONCRET & ACCESSIBLE) ===================== */
  T(
    "fnd_workday",
    "foundation",
    "work",
    "Ma journée type au travail",
    "Parler simplement de ton poste, de tes horaires et de ce que tu fais chaque jour.",
    "his typical workday, main tasks, meetings, colleagues and what makes a good day at work",
    "Walk me through a typical Tuesday for you: how does your workday usually start?",
    ["in the morning", "in charge of", "team meeting", "to deal with"],
    ["I usually start at ...", "Most of my day is spent ..."]
  ),
  T(
    "fnd_weekend",
    "foundation",
    "daily",
    "Mon dernier week-end et mes projets",
    "Raconter ce que tu as fait ce week-end et ce qui est prévu cette semaine.",
    "what he did last weekend, family activities, rest, hobbies and plans for the coming weekend",
    "How was your weekend? Did you do anything relaxing, or was it busy with family?",
    ["to catch up", "outdoors", "quiet weekend", "looking forward to"],
    ["Last weekend, we went ...", "Next weekend, I plan to ..."]
  ),
  T(
    "fnd_hotel_resto",
    "foundation",
    "travel",
    "Au restaurant et à l'hôtel à l'étranger",
    "Commander, poser des questions pratiques et régler un petit souci simplement.",
    "ordering at a restaurant abroad, asking for recommendations, checking into a hotel and asking practical questions",
    "Imagine you just arrived in London for two days. What kind of place do you look for to have dinner on the first night?",
    ["to book a table", "local dish", "included", "could we have"],
    ["Could you recommend ...?", "I'd rather have ..."]
  ),
  T(
    "fnd_hobbies",
    "foundation",
    "daily",
    "Ce que j'aime faire pour décompresser",
    "Sport, séries, cuisine ou sorties : parler de tes goûts naturellement.",
    "free time after work, sports, music, watching series, cooking and how he relaxes",
    "After a long day at work, what is your favourite way to switch off and relax?",
    ["to unwind", "twice a week", "keen on", "it helps me"],
    ["When I have free time, I like ...", "I've been interested in ..."]
  ),
  T(
    "fnd_car_daily",
    "foundation",
    "tech",
    "Ma voiture et mes trajets",
    "Parler conduite, trajets quotidiens et ce que tu regardes dans une voiture.",
    "driving habits, daily commute, what he likes in a car, comfort vs consumption",
    "Do you drive to work every day, or do you mostly use your car on weekends and trips?",
    ["daily commute", "reliable", "fuel consumption", "comfortable"],
    ["It takes me about ... to get to ...", "What I like most is ..."]
  ),

  /* ===================== PALIER B1 / B1+ (EXPÉRIENCES & EXPLICATIONS) ===================== */
  T(
    "int_remote",
    "intermediate",
    "work",
    "Télétravail vs présence au bureau",
    "Expliquer comment ton équipe s'organise, les vrais avantages et les limites.",
    "remote work versus working from the office: productivity, team spirit, meetings and personal balance",
    "How does your team split the week between home and the office right now, and does that balance work for you?",
    ["hybrid policy", "team spirit", "to focus on", "face-to-face"],
    ["When I need to focus, I prefer ..., whereas ...", "It depends on the kind of meeting."]
  ),
  T(
    "int_project_story",
    "intermediate",
    "work",
    "Un projet dont je suis fier",
    "Raconter un projet du début à aujourd'hui : obstacle rencontré et résultat.",
    "telling the story of a real work project: what the problem was, how the team solved it, and results today",
    "Tell me about a project at work that started out difficult, but turned out well in the end. What happened?",
    ["to roll out", "obstacle", "turned out", "since then"],
    ["At first we struggled with ..., so we ...", "Since we launched it, ..."]
  ),
  T(
    "int_best_trip",
    "intermediate",
    "travel",
    "Un voyage marquant (ou une vraie galère)",
    "Raconter une destination qui t'a surpris ou un imprévu qu'il a fallu gérer.",
    "a memorable trip or travel mishap abroad, cultural surprises, solving unexpected issues",
    "What is one trip that didn't go as planned, or a place that completely surprised you?",
    ["unexpected", "to sort out", "off the beaten track", "worth it"],
    ["We ended up having to ...", "What surprised me most was ..."]
  ),
  T(
    "int_screens_kids",
    "intermediate",
    "daily",
    "Les écrans, les enfants et les règles à la maison",
    "Comparer notre enfance à aujourd'hui et expliquer comment tu poses un cadre.",
    "smartphones, teenagers and children, family rules around screen time, school and independence",
    "How do you handle phones and screen time at home without turning every evening into a negotiation?",
    ["screen time", "to set rules", "compared to", "reasonable"],
    ["Compared to when we were kids, ...", "I try to make sure they ..."]
  ),
  T(
    "int_ev_cars",
    "intermediate",
    "tech",
    "Passer ou non à la voiture électrique",
    "Comparer thermique, hybride et électrique sur le prix, l'usage et l'autonomie.",
    "electric vs hybrid vs petrol cars in real life: price, charging on holidays, reliability and resale value",
    "If you had to change cars tomorrow, would you go full electric, hybrid, or stick to petrol—and why?",
    ["charging station", "long-distance", "cost-effective", "resale value"],
    ["For daily trips it makes sense, but ...", "I'd wait until ..."]
  ),
  T(
    "int_series_movie",
    "intermediate",
    "daily",
    "Une série ou un film à recommander",
    "Résumer l'histoire sans spoiler et expliquer pourquoi ça vaut le détour.",
    "recommending a great series, movie or documentary: storyline, atmosphere and why it hooked him",
    "Have you watched a series or movie recently that really hooked you from the first episode?",
    ["plot", "character", "worth watching", "well-paced"],
    ["It's about someone who ...", "The reason it works so well is ..."]
  ),
  T(
    "int_sport_energy",
    "intermediate",
    "daily",
    "Tenir une routine sport & énergie",
    "Expliquer comment garder la forme avec un boulot prenant et la vie de famille.",
    "keeping energy high during busy workweeks: sport, sleep, motivation and realistic routines",
    "With work and family, what actually works for you to stay fit and keep your energy up?",
    ["consistent", "lack of time", "to clear my head", "habit"],
    ["Whenever I skip it for a week, ...", "I've been trying to ..."]
  ),

  /* ===================== PALIER B2 / C1 (NUANCES, STRATÉGIE & DÉBATS) ===================== */
  T(
    "adv_ai_jobs",
    "advanced",
    "tech",
    "L'IA va-t-elle vraiment transformer nos métiers ?",
    "Distinguer le buzz des vrais gains dans la data, le management et la décision.",
    "AI in corporate data and operations: hype vs measurable ROI, governance, team adoption and critical thinking",
    "In data and operations, where do you see AI delivering real ROI today—and where is it mostly executive hype?",
    ["measurable ROI", "overhyped", "bottleneck", "human judgement"],
    ["While AI speeds up ..., the real bottleneck remains ...", "Unless the underlying data is clean, ..."]
  ),
  T(
    "adv_tough_tradeoff",
    "advanced",
    "work",
    "Trancher entre vitesse et qualité",
    "Défendre un arbitrage stratégique face à une direction pressée.",
    "executive trade-offs between shipping fast and building clean architecture or reliable data pipelines",
    "When senior leadership pushes for a fast release that you know creates technical debt, how do you push back constructively?",
    ["trade-off", "short-term gain", "to push back", "in the long run"],
    ["If we cut corners now, we'll end up paying for it when ...", "While I understand the urgency, ..."]
  ),
  T(
    "adv_four_day",
    "advanced",
    "debate",
    "La semaine de 4 jours : progrès ou mirage ?",
    "Débattre de l'impact réel sur les clients, la charge mentale et l'équité entre métiers.",
    "debating the 4-day workweek across operational vs office roles: productivity, fairness and customer service",
    "Some companies claim a four-day workweek boosts productivity with zero downside. Do you buy that argument in an operational business?",
    ["operational constraint", "unrealistic", "burnout", "to compress"],
    ["It may work for ..., whereas in customer-facing roles ...", "The unintended consequence would be ..."]
  ),
  T(
    "adv_leadership",
    "advanced",
    "work",
    "Pourquoi de bons experts font parfois de mauvais managers",
    "Analyser la transition expert → leader, la délégation et la culture du feedback.",
    "why top technical performers often struggle when promoted to management: ego, delegation, ambiguity and trust",
    "Companies love promoting their best technical expert into management—and often regret it. Why does that transition fail so often?",
    ["to micro-manage", "empowerment", "mindset shift", "accountability"],
    ["Being great at solving problems yourself is very different from ...", "Had I known earlier that ..."]
  ),
  T(
    "adv_city_future",
    "advanced",
    "debate",
    "Faut-il encore vivre dans une grande métropole ?",
    "Peser opportunités de carrière, coût de la vie, mobilité et qualité de vie.",
    "the future of big cities vs mid-sized towns: housing costs, career ceiling, family life and social fabric",
    "Do major cities like Paris or London still offer an unbeatable edge for a career, or has the equation flipped?",
    ["cost of living", "career ceiling", "trade-off", "quality of life"],
    ["Up to a certain point in your career ..., however ...", "Were I to relocate today, I'd prioritise ..."]
  ),
];

/* Sélectionne et trie les thématiques adaptées au niveau réel de l'utilisateur :
   1. Les sujets de SA bande de niveau en premier (recommandés pour lui)
   2. Puis ceux d'un cran au-dessus / en dessous s'il veut explorer. */
export function selectTopicsForLevel(profile, today = "2026-12-10", category = "all") {
  const ab = ensureAbility(profile || {}, today).ability;
  const spkTheta = ab.domains.speaking.theta;
  const measuredLevel = describeTheta(overallTheta(ab)).level;
  const targetLevel = challengeLevel(spkTheta, null);
  const userBand = levelBand(measuredLevel);
  const targetBand = levelBand(targetLevel);

  const bandRank = (b) => {
    if (b === userBand) return 0;
    if (b === targetBand) return 1;
    return 2;
  };

  const pool = category === "all" ? CONVERSATION_TOPICS : CONVERSATION_TOPICS.filter((t) => t.category === category);
  const sorted = [...pool].sort((a, b) => bandRank(a.band) - bandRank(b.band));

  return {
    measuredLevel,
    targetLevel,
    userBand,
    bandLabel: BAND_META[userBand].label,
    topics: sorted.map((t) => ({
      ...t,
      recommended: t.band === userBand || t.band === targetBand,
    })),
  };
}

export function buildCustomTopic(rawText, level = "B1") {
  const clean = String(rawText || "").trim().slice(0, 140);
  if (!clean) return null;
  const band = levelBand(level);
  return {
    id: `custom_${clean.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24) || "topic"}`,
    band,
    category: "custom",
    title: clean,
    subtitleFr: `Discussion sur mesure adaptée à ton niveau (${level}).`,
    briefEn: `a lively, natural spoken conversation about: "${clean}". Adapt complexity, vocabulary and follow-up questions strictly to his level`,
    starterEn: "",
    vocab: band === "foundation"
      ? ["in my opinion", "for example", "usually", "important"]
      : band === "intermediate"
        ? ["from my point of view", "for instance", "it depends on", "compared to"]
        : ["from my perspective", "trade-off", "on the other hand", "in practice"],
    structures: band === "foundation"
      ? ["I think that ...", "For example, ..."]
      : band === "intermediate"
        ? ["What I find interesting is ...", "It depends on ..."]
        : ["While I see why ..., in practice ...", "The key trade-off here is ..."],
  };
}

export function buildTopicConversationConfig(topic, profile, today = "2026-12-10", styleId = "friendly") {
  const ab = ensureAbility(profile || {}, today).ability;
  const spkTheta = ab.domains.speaking.theta;
  const measured = describeTheta(overallTheta(ab)).level;
  const targetLevel = challengeLevel(spkTheta, null);
  const band = topic.band || levelBand(measured);
  const bandGuide = (BAND_META[band] || BAND_META.intermediate).coachGuidanceEn;
  const style = CONVERSATION_STYLES.find((s) => s.id === styleId) || CONVERSATION_STYLES[0];

  const vocabHint = (topic.vocab || []).join(", ");
  const structHint = (topic.structures || []).join(" / ");

  const module = {
    id: `conv_${topic.id}`,
    level: targetLevel,
    title: `Discussion : ${topic.title}`,
    description: topic.subtitleFr,
    criteria: `Échange interactif tenu au niveau ${targetLevel}, idées développées et réaction naturelle aux relances.`,
    exampleExpected: (topic.structures && topic.structures[0]) || "",
    objectivePrompt:
      `INTERACTIVE SPOKEN CONVERSATION on "${topic.title}" (${topic.briefEn}). ` +
      `${style.promptEn} ` +
      `LEVEL ADAPTATION (measured: ${measured}, target: ${targetLevel}): ${bandGuide} ` +
      (topic.starterEn ? `Open the conversation naturally with this first question (or a very close natural variant): "${topic.starterEn}". ` : "") +
      (vocabHint ? `Create natural moments where expressions like [${vocabHint}] fit naturally. ` : "") +
      (structHint ? `Encourage structures like [${structHint}]. ` : ""),
    targetCategories: ["sentence_structure", "lexical_choice", "register"],
    requiredContexts: 1,
    minWordsPerSession: 40,
  };

  const theme = {
    id: `topic_${topic.category || "free"}`,
    label: topic.title,
    brief: topic.briefEn,
  };

  return {
    module,
    theme,
    style,
    band,
    measuredLevel: measured,
    targetLevel,
    objectives: [
      `Échanger naturellement sur « ${topic.title} »`,
      `Développer tes réponses avec tes propres exemples`,
      `Placer si possible : ${(topic.vocab || []).slice(0, 3).join(", ")}`,
    ],
  };
}
