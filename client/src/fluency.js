/* Fluidité 3-2-1 (technique 4/3/2 de Maurice et Nation, adaptée) : données et calculs. */

export const ROUNDS = [120, 90, 60];

export const FLUENCY_TOPICS = [
  { id: "job", fr: "Ton métier et ton équipe", en: "Describe your job, your team and what a good week looks like for you." },
  { id: "proud", fr: "Un projet dont tu es fier", en: "Talk about a project you are proud of: the context, what you did and the result." },
  { id: "problem", fr: "Un problème résolu récemment", en: "Describe a problem you solved recently at work: what happened, what you did and what you learned." },
  { id: "change", fr: "Ce que tu changerais dans ton entreprise", en: "If you could change one thing in your company, what would it be and why?" },
  { id: "goals", fr: "Tes objectifs pour l'année", en: "What are your professional goals for the next twelve months, and how will you reach them?" },
  { id: "remote", fr: "Le télétravail", en: "Is remote work a good thing for companies? Give your opinion with examples." },
  { id: "ai", fr: "L'intelligence artificielle au travail", en: "How is artificial intelligence changing your job and your industry?" },
  { id: "trip", fr: "Un voyage marquant", en: "Tell me about a trip that left a strong impression on you." },
];

export const fluencyModule = (topic) => ({
  id: "fluency",
  level: "B1",
  title: `Fluidité 3-2-1 : ${topic.fr}`,
  description: topic.en,
  criteria: "Il parle de façon continue sur le sujet, développe ses idées et applique les corrections reçues entre les tours.",
  exampleExpected: "",
  objectivePrompt: "",
  targetCategories: ["sentence_structure"],
  requiredContexts: 1,
  minWordsPerSession: 40,
});

/* Variation d'une mesure entre le premier et le dernier tour, en pourcentage. */
export function roundGain(rounds, key) {
  const a = rounds[0] && rounds[0].metrics && rounds[0].metrics[key];
  const b = rounds[rounds.length - 1] && rounds[rounds.length - 1].metrics && rounds[rounds.length - 1].metrics[key];
  if (!a || b == null) return null;
  return Math.round(((b - a) / a) * 100);
}
