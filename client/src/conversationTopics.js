/* ------------------------------------------------------------------ */
/* Cours de conversation orale : large choix de sujets (pro, actu,     */
/* société, quotidien, voyages, débats) + sujet personnalisé libre,    */
/* adaptés au niveau mesuré de l'utilisateur (+1 cran).                */
/* Fichier pur et testable, sans dépendance React ni navigateur.       */
/* ------------------------------------------------------------------ */

import { challengeLevel, describeTheta, ensureAbility, overallTheta } from "./ability.js";

export const TOPIC_CATEGORIES = [
  { id: "work", label: "Travail & Leadership" },
  { id: "tech", label: "IA, Tech & Société" },
  { id: "life", label: "Vie, Culture & Quotidien" },
  { id: "travel", label: "Voyages & Imprévus" },
  { id: "debate", label: "Débats & Opinions" },
];

const T = (id, category, title, subtitleFr, briefEn, starterEn, vocab, structures) => ({
  id,
  category,
  title,
  subtitleFr,
  briefEn,
  starterEn,
  vocab,
  structures,
});

export const CONVERSATION_TOPICS = [
  /* ---- Travail & Leadership ---- */
  T(
    "top_remote",
    "work",
    "Télétravail vs bureau",
    "Productivité, cohésion d'équipe et équilibre au quotidien.",
    "remote work versus working from the office: productivity, team culture, trust and hybrid rules",
    "How does your company handle remote work right now, and what works or doesn't work for your team?",
    ["hybrid policy", "team cohesion", "to micro-manage", "flexibility"],
    ["While remote work saves time, ...", "It depends on how autonomous the team is."]
  ),
  T(
    "top_ai_work",
    "work",
    "L'IA dans mon métier",
    "Ce que l'IA change concrètement dans la data et les équipes.",
    "how AI tools are changing daily work, data analysis, automation, fears and real productivity gains",
    "Where do you see AI actually saving time in your daily work, and where is it still overrated?",
    ["to automate", "overrated", "time-consuming", "human oversight"],
    ["We use it to ..., whereas ...", "The main risk is that ..."]
  ),
  T(
    "top_difficult_decision",
    "work",
    "Une décision difficile au travail",
    "Raconter un arbitrage, un projet tendu ou un changement de cap.",
    "a tough professional decision, weighing trade-offs under pressure, lessons learned and team reaction",
    "Tell me about a tough decision you had to make at work recently. What were the options on the table?",
    ["trade-off", "under pressure", "to push back", "in hindsight"],
    ["If we had waited longer, we would have ...", "I decided to ... because ..."]
  ),
  T(
    "top_good_manager",
    "work",
    "Qu'est-ce qu'un bon manager ?",
    "Autonomie, exigence, retours honnêtes et erreurs de management.",
    "what makes a great manager versus a bad one, giving feedback, delegating and motivating people",
    "Thinking about the best manager you have ever had, what did they do differently from the others?",
    ["to delegate", "trustworthy", "constructive feedback", "accountable"],
    ["A good manager lets you ..., instead of ...", "What matters most to me is ..."]
  ),

  /* ---- IA, Tech & Société ---- */
  T(
    "top_screens",
    "tech",
    "Les écrans et nos enfants",
    "Téléphones, réseaux sociaux, règles à la maison et attention.",
    "smartphones, social media and children or teenagers: family rules, attention span and real-world habits",
    "Do you think smartphones and social media are harder to manage for kids today than TV was for our generation?",
    ["screen time", "attention span", "to set boundaries", "addictive"],
    ["Compared to when we were kids, ...", "I try to make sure that ..."]
  ),
  T(
    "top_cars_future",
    "tech",
    "Voitures électriques et mobilité",
    "Transition automobile, prix, autonomie et habitudes de conduite.",
    "electric cars, the future of the automotive industry, charging infrastructure, cost and driving habits",
    "Are you convinced by electric cars today, or do you feel the transition is happening too fast?",
    ["range anxiety", "charging station", "cost-effective", "in the long run"],
    ["Even though electric cars are cleaner, ...", "In five years, I expect people to ..."]
  ),
  T(
    "top_news_overload",
    "tech",
    "Surcharge d'infos et actualités",
    "Comment s'informer sans se laisser envahir par le bruit continu.",
    "news overload, notifications, staying informed without stress and trusting information online",
    "How do you keep up with the news today without feeling overwhelmed by constant notifications?",
    ["overwhelming", "reliable source", "to switch off", "headline"],
    ["I used to check the news all day, but now ...", "It helps me focus on ..."]
  ),

  /* ---- Vie, Culture & Quotidien ---- */
  T(
    "top_sport_energy",
    "life",
    "Sport, santé et énergie",
    "Tenir une routine malgré un agenda chargé.",
    "staying fit, sports habits, sleep, managing stress and finding time in a busy week",
    "With a busy job and family life, how do you manage to keep your energy up during the week?",
    ["daily routine", "to unwind", "consistent", "lack of time"],
    ["Whenever I skip exercise, I notice that ...", "I have been trying to ... for ..."]
  ),
  T(
    "top_movies_series",
    "life",
    "Un film ou une série marquante",
    "Raconter l'intrigue, donner son avis sans spoiler et recommander.",
    "a memorable movie, series or book: plot, characters, why it stood out and recommendations",
    "What is the best series or movie you have watched recently, and why would you recommend it?",
    ["plot twist", "well-written", "worth watching", "character"],
    ["It tells the story of someone who ...", "What I liked most about it was ..."]
  ),
  T(
    "top_food_cooking",
    "life",
    "Cuisine, restos et bonnes tables",
    "Plats préférés, cuisiner à la maison vs sortir au restaurant.",
    "food culture, cooking at home on weeknights, favourite restaurants and memorable meals",
    "Do you enjoy cooking during the week, or is it mostly about keeping things quick and simple?",
    ["from scratch", "value for money", "comfort food", "to book a table"],
    ["On weekdays I tend to ..., whereas on weekends ...", "The best meal I have ever had was ..."]
  ),
  T(
    "top_parenting",
    "life",
    "Transmettre aux enfants",
    "Éducation, autonomie, école et valeurs importantes aujourd'hui.",
    "raising kids today, school pressure, independence and the values that matter most in adult life",
    "What is one skill or value schools don't really teach, that you think every kid needs today?",
    ["self-confidence", "curiosity", "to figure things out", "open-minded"],
    ["I want kids to understand that ...", "The earlier they learn to ..., the better."]
  ),

  /* ---- Voyages & Imprévus ---- */
  T(
    "top_best_trip",
    "travel",
    "Un voyage qui t'a marqué",
    "Destination, surprises sur place et souvenirs forts.",
    "a memorable trip abroad, cultural surprises, places off the beaten track and travel stories",
    "What is one place you have travelled to that really surprised you, for better or for worse?",
    ["off the beaten track", "breathtaking", "overcrowded", "unexpected"],
    ["I had never seen ... before I went to ...", "If I went back, I would ..."]
  ),
  T(
    "top_travel_mishap",
    "travel",
    "Galères de voyage et imprévus",
    "Vol annulé, bagage perdu, malentendu en anglais et débrouille.",
    "travel mishaps: delayed flights, lost luggage, hotel mix-ups and solving unexpected problems abroad",
    "Have you ever had a trip where things went completely wrong? How did you sort it out?",
    ["delayed flight", "to sort out", "refund", "stressful"],
    ["We ended up having to ...", "Luckily, we managed to ..."]
  ),
  T(
    "top_live_abroad",
    "travel",
    "Vivre un an à l'étranger",
    "Dans quel pays partir, pour quel rythme de vie et quels défis.",
    "living abroad for a year: choosing a city or country, lifestyle changes, language and adaptation",
    "If you could live and work in any English-speaking city for one year, where would you go and why?",
    ["quality of life", "cost of living", "to settle in", "pace of life"],
    ["If I had the chance to move, I'd pick ...", "The hardest part would probably be ..."]
  ),

  /* ---- Débats & Opinions ---- */
  T(
    "top_four_day_week",
    "debate",
    "La semaine de 4 jours",
    "Vraie avancée ou casse-tête d'organisation pour les entreprises ?",
    "the four-day workweek debate: productivity, customer service, stress and whether it works in every sector",
    "Some companies are testing a four-day workweek for the same pay. Could that realistically work in your industry?",
    ["productivity", "burnout", "realistic", "workload"],
    ["In theory it sounds great; however, ...", "It would only work if ..."]
  ),
  T(
    "top_luck_effort",
    "debate",
    "Talent, travail ou chance ?",
    "Ce qui fait vraiment réussir une carrière ou un projet.",
    "the role of hard work, timing, network and luck in career success, with personal examples",
    "When you look at people who succeed in their career, how much of it comes down to hard work versus luck and timing?",
    ["turning point", "opportunity", "mindset", "network"],
    ["Hard work is essential, although ...", "Looking back, I realise that ..."]
  ),
  T(
    "top_city_country",
    "debate",
    "Grande ville vs calme au vert",
    "Où vit-on le mieux aujourd'hui quand on travaille ?",
    "living in a major city versus a smaller town or the countryside: transport, opportunities, space and calm",
    "As remote work grows, do big cities still make sense, or is life better in a smaller town?",
    ["commute", "peace and quiet", "cultural life", "trade-off"],
    ["Living in a big city gives you ..., whereas ...", "At this stage of my life, I prefer ..."]
  ),
];

/* Construit un sujet sur mesure quand l'utilisateur tape ou dicte son propre thème. */
export function buildCustomTopic(rawText) {
  const clean = String(rawText || "").trim().slice(0, 140);
  if (!clean) return null;
  return {
    id: `custom_${clean.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24) || "topic"}`,
    category: "custom",
    title: clean,
    subtitleFr: "Sujet libre choisi par toi · discussion guidée et rebonds naturels.",
    briefEn: `an engaging, natural spoken discussion about: "${clean}". Explore concrete examples, personal experience, pros and cons, and follow-up perspectives`,
    starterEn: "",
    vocab: ["from my perspective", "for instance", "on the other hand", "in practice"],
    structures: ["What I find interesting about this is ...", "It really depends on ...", "For example, in my case ..."],
  };
}

/* Calibre le module et le thème de séance pour TalkTab.startSession, adapté au niveau mesuré. */
export function buildTopicConversationConfig(topic, profile, today = "2026-12-09") {
  const ab = ensureAbility(profile || {}, today).ability;
  const spkTheta = ab.domains.speaking.theta;
  const measured = describeTheta(overallTheta(ab)).level;
  const targetLevel = challengeLevel(spkTheta, null);

  const vocabHint = (topic.vocab || []).join(", ");
  const structHint = (topic.structures || []).join(" / ");

  const module = {
    id: `conv_${topic.id}`,
    level: targetLevel,
    title: `Cours conversation : ${topic.title}`,
    description: topic.subtitleFr,
    criteria: `Échange fluide et développé au niveau ${targetLevel}, idées justifiées par des exemples concrets et connecteurs naturels.`,
    exampleExpected: (topic.structures && topic.structures[0]) || "",
    objectivePrompt:
      `CONVERSATION COURSE on "${topic.title}" (${topic.briefEn}). ` +
      `Act as a sharp, warm English conversation partner and coach at CEFR ${targetLevel} (measured level: ${measured}). ` +
      (topic.starterEn ? `Open naturally around this angle: "${topic.starterEn}". ` : "") +
      "React genuinely to his ideas, share a brief counterpoint or angle of your own (1 sentence), then ask ONE open follow-up question that pushes him to give examples, compare, nuance or justify. " +
      (vocabHint ? `Create natural openings where he can use expressions like: ${vocabHint}. ` : "") +
      (structHint ? `Encourage structures like: ${structHint}. ` : ""),
    targetCategories: ["sentence_structure", "lexical_choice", "register"],
    requiredContexts: 1,
    minWordsPerSession: 45,
  };

  const theme = {
    id: `topic_${topic.category || "free"}`,
    label: topic.title,
    brief: topic.briefEn,
  };

  return {
    module,
    theme,
    measuredLevel: measured,
    targetLevel,
    objectives: [
      `Développer ton point de vue sur « ${topic.title} » en 2 ou 3 phrases par tour`,
      `Appuyer tes idées avec un exemple concret ou une comparaison`,
      `Placer au moins une expression clé : ${(topic.vocab || []).slice(0, 3).join(", ")}`,
    ],
  };
}
