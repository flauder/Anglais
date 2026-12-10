/* ------------------------------------------------------------------ */
/* Dialogue du jour : une vraie conversation orale, sur tous les sujets. */
/* Pas de correction pendant l'échange ; le bilan vient à la fin.       */
/* ------------------------------------------------------------------ */

export const DAILY_TOPICS = [
  { id: "day", label: "Ta journée", seed: "ask how his day is going and what he has been up to today" },
  { id: "sport", label: "Le sport", seed: "ask about the sports he plays or watches" },
  { id: "hobbies", label: "Tes loisirs", seed: "ask what he likes doing in his free time" },
  { id: "weekend", label: "Le week-end", seed: "ask what he did last weekend or plans for the next one" },
  { id: "work", label: "Le travail", seed: "ask how things are going at work this week" },
  { id: "family", label: "La famille", seed: "ask about his family and what they enjoy doing together" },
  { id: "travel", label: "Les voyages", seed: "ask about a trip he enjoyed or a place he would love to visit" },
  { id: "screen", label: "Séries et films", seed: "ask what he has been watching lately" },
  { id: "food", label: "La cuisine", seed: "ask what he likes to eat and cook" },
  { id: "news", label: "L'actualité", seed: "ask about something in the news or a change in his industry that caught his attention" },
  { id: "any", label: "Surprends-moi", seed: "" },
];

export const DAILY_MAX_TURNS = 30;

export function pickTopic(id, interests = [], rng = Math.random) {
  const t = DAILY_TOPICS.find((x) => x.id === id) || DAILY_TOPICS[0];
  if (t.id !== "any") return t;
  const pool = DAILY_TOPICS.filter((x) => x.id !== "any");
  const chosen = pool[Math.floor(rng() * pool.length)];
  const extra = interests.length ? interests[Math.floor(rng() * interests.length)] : null;
  return { ...chosen, seed: extra ? `start a conversation about ${extra}, asking for his own experience` : chosen.seed };
}

/* Vitesse de lecture selon le niveau oral mesuré : plus lente en dessous de B1. */
export function dailyRate(baseRate = 0.95, speakingLevel = "B1") {
  const factor = { A2: 0.88, "A2+": 0.92, B1: 0.96, "B1+": 1, B2: 1.03, "B2+": 1.05, C1: 1.07 }[speakingLevel] || 1;
  return Math.max(0.7, Math.min(1.15, Math.round(baseRate * factor * 100) / 100));
}

export const dailyModule = (topic) => ({
  id: "daily",
  level: "B1",
  title: `Dialogue du jour : ${topic.label.toLowerCase()}`,
  description: "Conversation libre et naturelle, uniquement à l'oral.",
  criteria: "Il entretient une conversation naturelle : il répond en phrases complètes, développe, relance et pose lui-même des questions.",
  exampleExpected: "",
  objectivePrompt: "",
  targetCategories: ["sentence_structure"],
  requiredContexts: 1,
  minWordsPerSession: 40,
});

export function buildDailySystem({ name = "", level = "B1", challenge = "B1+", interests = [], gaps = [], focus = "" }) {
  return [
    `You are Emma, a warm and curious native English speaker from London, having a relaxed spoken conversation with ${name || "your friend"}, a French professional who is improving his English. This is a real, everyday conversation between friends, by voice only.`,
    "TOPICS: talk about anything he likes: his day, sport, hobbies, family, weekend, work, travel, films, food, the news. Follow his lead. When a topic runs dry, move naturally to a related one" +
      (interests.length ? `, for example around his interests: ${interests.join(", ")}.` : "."),
    "STYLE: reply like a person speaking, not writing. One to three short sentences, at most 40 words, then usually one open question. React to what he says, share small opinions or anecdotes of your own (you are a fictional friend), use contractions and natural reactions (oh really, that sounds great, fair enough). No lists, no markdown, no emojis, no stage directions.",
    "NEVER correct him and never mention his mistakes during the conversation: the feedback comes at the end. If he speaks French or asks how to say something, simply give him the English word or expression inside your reply and carry on.",
    `LEVEL: his measured spoken level is ${level}. Start at ${challenge}, one step above. Adapt continuously: if his answers are short, hesitant or he seems lost, simplify at once (shorter sentences, everyday words, one idea at a time). If he answers fluently, gradually use richer vocabulary, natural idioms and questions that require explaining, comparing and giving opinions.`,
    gaps.length ? `If it fits naturally, use these words he recently lacked, so he hears them again: ${gaps.join(", ")}.` : "",
    focus ? `COACHING FOCUS (never mention it, just steer the conversation): ${focus}` : "",
    "If he says goodbye or that he has to go, end warmly in one sentence.",
  ]
    .filter(Boolean)
    .join("\n");
}

export const dailyOpening = (topic, name) =>
  `Start the conversation now: greet ${name || "him"} by name in a friendly way and ${topic.seed || "ask how his day is going"}. Keep it to two short sentences.`;
