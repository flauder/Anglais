/* Leçons complémentaires (V14) : mêmes champs que LESSONS dans content.js. */

const Q = (q, options, answer, why) => ({ q, options, answer, why });
const P = (wrong, right, noteFr) => ({ wrong, right, noteFr });

export const LESSONS_V14 = [
  {
    id: "les_articles",
    level: "A2+",
    title: "Articles et noms indénombrables",
    categories: ["article_determiner", "french_transfer"],
    keywords: ["advice", "information", "news", "article", "the life"],
    introFr:
      "Certains mots sont dénombrables en français mais pas en anglais : advice, information, news, work, furniture. Ils n'ont ni pluriel ni « a ». Et on n'utilise pas the pour parler d'une généralité.",
    whyFr: "Le français dit « des informations », « un conseil », « la vie est chère ». L'anglais dit some information, some advice, life is expensive.",
    patterns: [
      P("She gave me an advice.", "She gave me some advice.", "advice est indénombrable : pas de a, pas de s."),
      P("I need informations about the offer.", "I need some information about the offer.", "information ne prend jamais de s."),
      P("The life is expensive in Paris.", "Life is expensive in Paris.", "Généralité : pas d'article."),
      P("I work in the finance.", "I work in finance.", "Un secteur ou un domaine en général : pas d'article."),
    ],
    exercises: [
      Q("Quelle phrase est correcte ?", ["Can you give me some informations?", "Can you give me some information?"], 1, "information est indénombrable."),
      Q("Quelle phrase est correcte ?", ["I have good news for you.", "I have a good news for you."], 0, "news est indénombrable : pas de a."),
      Q("Quelle phrase est correcte ?", ["The customers like the quality.", "The customers like quality."], 1, "Idée générale : quality sans article est plus naturel."),
      Q("Quelle phrase est correcte ?", ["He asked for an advice.", "He asked for some advice."], 1, "some advice ou a piece of advice."),
      Q("Quelle phrase est correcte ?", ["Unemployment is a major problem.", "The unemployment is a major problem."], 0, "Généralité : pas d'article."),
    ],
  },
  {
    id: "les_modals",
    level: "B1",
    title: "Modaux : must, have to, should, might",
    categories: ["register", "reflex_pattern"],
    keywords: ["must", "should", "have to", "might", "modal"],
    introFr:
      "Les verbes modaux (must, should, might, can) sont suivis directement du verbe, sans to. must exprime l'obligation forte, should le conseil, might une possibilité faible. mustn't interdit, don't have to dispense.",
    whyFr: "En français, « devoir » couvre tout. En anglais, chaque nuance a son modal : l'interdit, l'obligation, le conseil et la probabilité.",
    patterns: [
      P("I must to call him today.", "I must call him today.", "Pas de to après un modal."),
      P("You don't must park here.", "You mustn't park here.", "L'interdiction se dit mustn't."),
      P("We have not to wait.", "We don't have to wait.", "Absence d'obligation : don't have to."),
      P("Maybe it is a problem with the data.", "It might be a problem with the data.", "might exprime une possibilité de façon naturelle."),
    ],
    exercises: [
      Q("Entrée interdite aux visiteurs : ", ["Visitors don't have to enter.", "Visitors mustn't enter."], 1, "mustn't = interdit."),
      Q("Tu n'es pas obligé de venir :", ["You don't have to come.", "You mustn't come."], 0, "don't have to = pas obligé."),
      Q("Un conseil à un collègue :", ["You should check the numbers again.", "You must to check the numbers again."], 0, "should + verbe, sans to."),
      Q("Possibilité faible :", ["He might be in the meeting.", "He must to be in the meeting."], 0, "might + verbe."),
      Q("Quelle phrase est correcte ?", ["She can to speak English.", "She can speak English."], 1, "Pas de to après can."),
    ],
  },
  {
    id: "les_prepositions",
    level: "B1",
    title: "Prépositions qui piègent les francophones",
    categories: ["preposition", "french_transfer"],
    keywords: ["interested", "agree", "wait", "responsible", "married", "at", "on", "in"],
    introFr:
      "Beaucoup d'erreurs viennent de prépositions copiées du français : interested in, responsible for, wait for, agree with. Pour les dates : on + jour, in + mois ou année, at + heure.",
    whyFr: "Le français dit « intéressé par », « responsable de », « attendre ». L'anglais impose sa propre préposition à chaque verbe ou adjectif.",
    patterns: [
      P("I'm interested by this project.", "I'm interested in this project.", "interested in."),
      P("I wait your answer.", "I'm waiting for your answer.", "wait for + complément."),
      P("She is responsible of the budget.", "She is responsible for the budget.", "responsible for."),
      P("We meet on Monday at the morning.", "We meet on Monday morning.", "Pas de at the : Monday morning."),
    ],
    exercises: [
      Q("Quelle phrase est correcte ?", ["I agree with you.", "I agree to you."], 0, "agree with someone."),
      Q("Quelle phrase est correcte ?", ["The meeting is on 5 May.", "The meeting is in 5 May."], 0, "on + date précise."),
      Q("Quelle phrase est correcte ?", ["I'm in charge of the CRM.", "I'm in charge from the CRM."], 0, "in charge of."),
      Q("Quelle phrase est correcte ?", ["We are waiting for the client.", "We are waiting the client."], 0, "wait for."),
      Q("Quelle phrase est correcte ?", ["I'm afraid of the delay.", "I'm afraid from the delay."], 0, "afraid of."),
    ],
  },
  {
    id: "les_comparison",
    level: "B1",
    title: "Comparer : than, as ... as, the more ... the more",
    categories: ["sentence_structure"],
    keywords: ["than", "as", "comparative", "more", "most"],
    introFr:
      "Un adjectif court prend -er (cheaper), un long prend more (more expensive). On compare avec than, et l'égalité avec as ... as. The same se construit avec as. « Plus ... plus » se dit the more ... the more.",
    whyFr: "Le français dit « le même que » et « plus cher que ». En anglais : the same as, but more expensive than, jamais the same than.",
    patterns: [
      P("This option is more cheap.", "This option is cheaper.", "Adjectif court : -er."),
      P("He is taller that me.", "He is taller than me.", "than, pas that."),
      P("It is the same than last year.", "It is the same as last year.", "the same as."),
      P("More we wait, more it costs.", "The more we wait, the more it costs.", "the + comparatif ... the + comparatif."),
    ],
    exercises: [
      Q("Quelle phrase est correcte ?", ["It's more easy than before.", "It's easier than before."], 1, "easy : easier."),
      Q("Quelle phrase est correcte ?", ["She is as competent as him.", "She is as competent than him."], 0, "as ... as."),
      Q("Quelle phrase est correcte ?", ["The results are the same as last month.", "The results are the same than last month."], 0, "the same as."),
      Q("Quelle phrase est correcte ?", ["The sooner, the better.", "The sooner, better."], 0, "the ... the ..."),
      Q("Quelle phrase est correcte ?", ["This tool is more useful than the old one.", "This tool is usefuler than the old one."], 0, "Adjectif long : more."),
    ],
  },
  {
    id: "les_passive",
    level: "B1+",
    title: "Le passif dans les rapports et les mails",
    categories: ["tense_aspect", "register"],
    keywords: ["passive", "was", "been", "is used"],
    introFr:
      "Le passif se forme avec be + participe passé. Il sert à parler du résultat plutôt que de la personne : The report was sent on Monday. Il est très fréquent dans les mails et rapports professionnels.",
    whyFr: "Le français préfère « on » ou la forme active. L'anglais professionnel utilise le passif pour rester neutre : The data is updated daily.",
    patterns: [
      P("The tool is using by 200 people.", "The tool is used by 200 people.", "be + participe passé, pas -ing."),
      P("The data was collect last week.", "The data was collected last week.", "Participe passé en -ed."),
      P("It was said me that the budget changed.", "I was told that the budget had changed.", "On passe la personne en sujet."),
      P("The system will be update soon.", "The system will be updated soon.", "will be + participe passé."),
    ],
    exercises: [
      Q("Quelle phrase est correcte ?", ["The invoice was paid yesterday.", "The invoice was pay yesterday."], 0, "was + participe passé."),
      Q("Quelle phrase est correcte ?", ["Reports are sent every Monday.", "Reports are sending every Monday."], 0, "are sent."),
      Q("Quelle phrase est correcte ?", ["The decision has been made.", "The decision has been make."], 0, "has been made."),
      Q("Quelle phrase est correcte ?", ["I was asked to join the call.", "I was asked join the call."], 0, "be asked to + verbe."),
      Q("Quelle phrase est correcte ?", ["The files will be deleted tomorrow.", "The files will delete tomorrow."], 0, "will be deleted."),
    ],
  },
  {
    id: "les_reported",
    level: "B1+",
    title: "Rapporter ce qui a été dit",
    categories: ["tense_aspect", "sentence_structure"],
    keywords: ["said", "told", "asked", "reported"],
    introFr:
      "Avec say, pas de personne directe : he said that. Avec tell, la personne suit : he told me that. Après un verbe au passé, le temps recule d'un cran : will devient would, is devient was.",
    whyFr: "Le français dit « il m'a dit que » sans reculer le temps. L'anglais décale souvent : He said he would call.",
    patterns: [
      P("He said me that he was late.", "He told me that he was late.", "tell + personne ; say sans personne."),
      P("She said that she will come.", "She said that she would come.", "will devient would après un verbe au passé."),
      P("He asked me if was I free.", "He asked me if I was free.", "Ordre sujet-verbe dans la question rapportée."),
      P("She told that she was ready.", "She said that she was ready.", "tell veut une personne."),
    ],
    exercises: [
      Q("Quelle phrase est correcte ?", ["He told me the meeting was cancelled.", "He said me the meeting was cancelled."], 0, "tell me."),
      Q("Quelle phrase est correcte ?", ["She said she would send it.", "She said she will send it."], 0, "would après said."),
      Q("Quelle phrase est correcte ?", ["I asked him where he worked.", "I asked him where did he work."], 0, "Ordre sujet-verbe."),
      Q("Quelle phrase est correcte ?", ["They said they had finished.", "They said they have finished yesterday."], 0, "Recul : had finished."),
      Q("Quelle phrase est correcte ?", ["He asked me to call back.", "He asked me that I call back."], 0, "ask + personne + to."),
    ],
  },
  {
    id: "les_relative",
    level: "B2",
    title: "Relatives : who, which, that, whose, where",
    categories: ["sentence_structure", "register"],
    keywords: ["which", "who", "that", "whose", "where"],
    introFr:
      "who pour les personnes, which pour les choses, that pour les deux dans une relative déterminative. whose indique la possession. Une relative entre virgules ajoute une information et n'accepte pas that.",
    whyFr: "Le français a qui, que, dont, où. L'anglais choisit selon la personne ou la chose, et supprime souvent le pronom quand il est complément.",
    patterns: [
      P("The man which called is my manager.", "The man who called is my manager.", "who pour une personne."),
      P("The report who I sent is attached.", "The report that I sent is attached.", "who est réservé aux personnes."),
      P("The client of who we lost the contract.", "The client whose contract we lost.", "whose = dont, possession."),
      P("My CEO, that is based in Lyon, agreed.", "My CEO, who is based in Lyon, agreed.", "Entre virgules : pas de that."),
    ],
    exercises: [
      Q("Quelle phrase est correcte ?", ["The team that built it is great.", "The team which built they is great."], 0, "that sujet."),
      Q("Quelle phrase est correcte ?", ["The office where I work is small.", "The office where I work there is small."], 0, "where suffit."),
      Q("Quelle phrase est correcte ?", ["The project, which started in May, is late.", "The project, that started in May, is late."], 0, "Entre virgules : which."),
      Q("Quelle phrase est correcte ?", ["Anyone who needs help can ask.", "Anyone which needs help can ask."], 0, "who pour une personne."),
      Q("Quelle phrase est correcte ?", ["The analyst whose report we used is here.", "The analyst of who report we used is here."], 0, "whose."),
    ],
  },
  {
    id: "les_phrasal",
    level: "B1+",
    title: "Verbes à particule du monde professionnel",
    categories: ["lexical_choice", "register"],
    keywords: ["carry out", "look into", "come up with", "follow up", "put off", "phrasal"],
    introFr:
      "Les verbes à particule (look into, carry out, come up with) sonnent plus naturels que leurs équivalents latins (examine, realise, find). Retiens ceux que tu entendras tous les jours au travail.",
    whyFr: "Le français choisit souvent un verbe unique et formel. L'anglais courant préfère un verbe court plus une particule.",
    patterns: [
      P("We need to realise a study.", "We need to carry out a study.", "carry out : réaliser, mener."),
      P("I will examine the problem.", "I will look into the problem.", "look into : examiner, enquêter."),
      P("We must find a solution quickly.", "We must come up with a solution quickly.", "come up with : trouver une idée."),
      P("I will make a follow of this request.", "I will follow up on this request.", "follow up on : relancer, assurer le suivi."),
    ],
    exercises: [
      Q("Reporter une réunion :", ["We had to put off the meeting.", "We had to put out the meeting."], 0, "put off = reporter."),
      Q("Mener une étude :", ["They carried out a survey.", "They carried in a survey."], 0, "carry out."),
      Q("Trouver une idée :", ["She came up with a great idea.", "She came to a great idea."], 0, "come up with."),
      Q("Enquêter sur une panne :", ["Our team is looking into the outage.", "Our team is looking at into the outage."], 0, "look into."),
      Q("Assurer le suivi :", ["I will follow up with the client.", "I will follow down with the client."], 0, "follow up."),
    ],
  },
];
