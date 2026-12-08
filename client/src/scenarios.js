/* Jeux de rôle : une situation réelle, un rôle pour le coach, trois objectifs à atteindre. */

const S = (id, goal, title, context, coachRole, objectives, level = "B1") => ({ id, goal, title, context, coachRole, objectives, level });

export const SCENARIOS = [
  S("sc_interview", "interview", "Entretien d'embauche", "a job interview for a senior data and customer operations role in an international company", "a friendly but demanding hiring manager", ["Te présenter en une minute avec un parcours clair", "Raconter une réussite concrète avec un chiffre", "Expliquer pourquoi ce poste, et poser une question"], "B1+"),
  S("sc_status", "meetings", "Point d'avancement en réunion", "a weekly project status meeting with an international team", "a project director who wants facts and dates", ["Donner l'état du projet et le prochain jalon", "Annoncer un retard et en expliquer la cause", "Proposer une solution et demander une décision"]),
  S("sc_disagree", "meetings", "Désaccord avec un collègue", "a meeting where a colleague proposes to cut the data quality budget", "a confident colleague defending the cut", ["Reconnaître un point valable", "Exprimer ton désaccord poliment avec un argument", "Proposer un compromis"], "B1+"),
  S("sc_supplier", "negotiation", "Négocier avec un fournisseur", "a call with a software supplier who wants to raise prices by 15 percent", "a sales representative who resists", ["Refuser la hausse avec des arguments", "Négocier une contrepartie", "Conclure par un accord écrit"], "B2"),
  S("sc_customer", "meetings", "Client mécontent", "a phone call with a customer whose car delivery is two weeks late", "an upset customer", ["Écouter et reformuler le problème", "T'excuser sans t'engager à la légère", "Proposer une solution concrète et un délai"]),
  S("sc_present", "presentations", "Présenter des résultats", "presenting a dashboard of quarterly sales results to the management board", "a board member who asks sharp questions", ["Annoncer le message principal en une phrase", "Commenter deux chiffres avec une tendance", "Répondre à une objection"], "B1+"),
  S("sc_explain", "presentations", "Expliquer un sujet technique", "explaining what a data warehouse is and why it matters to a non-technical sales manager", "a curious but non-technical manager", ["Expliquer simplement avec une comparaison", "Donner un bénéfice concret pour son équipe", "Vérifier qu'il a compris"]),
  S("sc_smalltalk", "daily", "Échanges informels", "a coffee break at an international conference", "a friendly professional from another country", ["Te présenter et demander ce qu'il fait", "Rebondir sur sa réponse avec une question", "Proposer de rester en contact"], "A2+"),
  S("sc_hotel", "travel", "Problème à l'hôtel", "checking in at a hotel abroad where the booking cannot be found", "a polite but unhelpful receptionist", ["Expliquer le problème clairement", "Insister poliment pour une solution", "Obtenir une confirmation écrite"]),
  S("sc_onboard", "meetings", "Accueillir un nouvel arrivant", "welcoming a new English-speaking analyst in your team on their first day", "the new analyst, a bit nervous", ["Présenter l'équipe et son rôle", "Expliquer les priorités du premier mois", "Le mettre à l'aise et répondre à ses questions"]),
];

export const GOALS = [
  { id: "meetings", label: "Réunions et mails" },
  { id: "interview", label: "Entretiens d'embauche" },
  { id: "presentations", label: "Présentations" },
  { id: "negotiation", label: "Négociation" },
  { id: "travel", label: "Voyages" },
  { id: "daily", label: "Échanges du quotidien" },
];

export const INTERESTS = ["Data et IA", "Automobile", "Management", "Économie", "Technologie", "Sport", "Cinéma et séries", "Voyages", "Cuisine", "Santé et bien-être"];

export function scenarioModule(sc) {
  return {
    id: sc.id,
    level: sc.level,
    title: sc.title,
    description: sc.context,
    criteria: `Il a atteint ces objectifs : ${sc.objectives.join(" ; ")}.`,
    exampleExpected: "",
    objectivePrompt: `ROLEPLAY. Stay in character as ${sc.coachRole}. Never break character, never teach. Keep each reply to one to three sentences and react realistically. The learner must achieve these goals, in his own words: ${sc.objectives.join("; ")}. Create the right openings for each goal one after the other, and do not make it too easy.`,
    targetCategories: ["sentence_structure", "register"],
    requiredContexts: 1,
    minWordsPerSession: 40,
  };
}

export const scenarioTheme = (sc) => ({ id: sc.id, label: sc.title, brief: sc.context });

export function rankScenarios(goals = []) {
  return [...SCENARIOS].sort((a, b) => (goals.includes(b.goal) ? 1 : 0) - (goals.includes(a.goal) ? 1 : 0));
}
