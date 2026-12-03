/* Contenu pédagogique AGAIN (drills réflexes, banque de vocabulaire, cours et prompts pitch 60s). */

export const REFLEX_DRILLS = [
  {
    "id": "seed_want_you_to",
    "ruleKey": "reflex_pattern:want_someone_to",
    "category": "reflex_pattern",
    "faultyText": "I want that you send me the report",
    "correctText": "I want you to send me the report by Friday",
    "reformulationChallenge": "Dis la même chose de façon plus diplomate : tu aimerais qu'il t'envoie le rapport.",
    "note": "Après want, need, expect : personne + to + verbe. Jamais de that (le subjonctif français n'existe pas en anglais).",
    "drillCueFr": "Je veux que tu m'envoies le rapport d'ici vendredi.",
    "drillTargetEn": "I want you to send me the report by Friday"
  },
  {
    "id": "seed_want_to",
    "ruleKey": "reflex_pattern:want_to_verb",
    "category": "reflex_pattern",
    "faultyText": "I want understand the root cause",
    "correctText": "I want to understand the root cause before we decide",
    "reformulationChallenge": "Reformule avec 'I would like to' pour un ton plus formel.",
    "note": "want est toujours suivi de to avant un verbe. Le to ne disparaît jamais à l'oral.",
    "drillCueFr": "Je veux comprendre la cause racine avant que nous décidions.",
    "drillTargetEn": "I want to understand the root cause before we decide"
  },
  {
    "id": "seed_think_that",
    "ruleKey": "reflex_pattern:i_think_that",
    "category": "reflex_pattern",
    "faultyText": "For me is a bad idea",
    "correctText": "I think that this approach creates unnecessary risk",
    "reformulationChallenge": "Exprime la même réserve avec 'From my perspective'.",
    "note": "Une phrase anglaise a toujours un sujet et un verbe. 'I think that' est l'amorce réflexe pour poser un avis et gagner deux secondes.",
    "drillCueFr": "Je pense que cette approche crée un risque inutile.",
    "drillTargetEn": "I think that this approach creates unnecessary risk"
  },
  {
    "id": "seed_depends_on",
    "ruleKey": "reflex_pattern:it_depends_on",
    "category": "reflex_pattern",
    "faultyText": "It depends of the budget and of the team",
    "correctText": "It depends on how quickly we can align the team",
    "reformulationChallenge": "Nuance ta réponse : 'Cela dépend en grande partie de nos priorités.'",
    "note": "Toujours depend ON, jamais of. Ensuite : un nom ou un mot interrogatif (how, what, who).",
    "drillCueFr": "Cela dépend de la rapidité avec laquelle nous pouvons aligner l'équipe.",
    "drillTargetEn": "It depends on how quickly we can align the team"
  },
  {
    "id": "seed_depends_whether",
    "ruleKey": "reflex_pattern:depends_on_whether",
    "category": "reflex_pattern",
    "faultyText": "It depends if we have the budget",
    "correctText": "It depends on whether we have the budget",
    "reformulationChallenge": "Dis que la décision dépend de la disponibilité de l'équipe.",
    "note": "Pour un oui ou non après depend on, on utilise whether, pas if.",
    "drillCueFr": "Cela dépend de savoir si nous avons le budget.",
    "drillTargetEn": "It depends on whether we have the budget"
  },
  {
    "id": "seed_agree",
    "ruleKey": "french_transfer:agree_without_be",
    "category": "french_transfer",
    "faultyText": "I am agree with you",
    "correctText": "I agree with you on this point",
    "reformulationChallenge": "Exprime un accord partiel, avec 'to some extent'.",
    "note": "agree est un verbe, pas un adjectif : I agree, I don't agree. Jamais I am agree.",
    "drillCueFr": "Je suis d'accord avec toi sur ce point.",
    "drillTargetEn": "I agree with you on this point"
  },
  {
    "id": "seed_explain_to_me",
    "ruleKey": "french_transfer:explain_to_me",
    "category": "french_transfer",
    "faultyText": "Can you explain me the process?",
    "correctText": "Can you explain the process to me?",
    "reformulationChallenge": "Demande la même chose de façon plus polie avec 'Would you mind'.",
    "note": "explain, describe, suggest : la chose d'abord, puis to + personne.",
    "drillCueFr": "Peux-tu m'expliquer le processus ?",
    "drillTargetEn": "Can you explain the process to me"
  },
  {
    "id": "seed_actually_currently",
    "ruleKey": "french_transfer:actually_vs_currently",
    "category": "french_transfer",
    "faultyText": "Actually, I am responsible for a team of eighteen people",
    "correctText": "Currently, I am responsible for a team of eighteen people",
    "reformulationChallenge": "Présente ton rôle actuel en une phrase, avec 'I am in charge of'.",
    "note": "Actually veut dire en fait. Pour actuellement, on dit currently ou at the moment.",
    "drillCueFr": "Actuellement, je suis responsable d'une équipe de dix-huit personnes.",
    "drillTargetEn": "Currently, I am responsible for a team of eighteen people"
  },
  {
    "id": "seed_used_to_ing",
    "ruleKey": "french_transfer:be_used_to_ing",
    "category": "french_transfer",
    "faultyText": "I am used to manage a large team",
    "correctText": "I am used to managing a large team",
    "reformulationChallenge": "Explique que tu as l'habitude de travailler sous pression.",
    "note": "be used to + verbe en -ing exprime l'habitude. used to + base verbale parle d'une habitude passée (I used to manage...).",
    "drillCueFr": "J'ai l'habitude de gérer une grande équipe.",
    "drillTargetEn": "I am used to managing a large team"
  },
  {
    "id": "seed_for_since",
    "ruleKey": "tense_aspect:present_perfect_for_since",
    "category": "tense_aspect",
    "faultyText": "I work on this project since eighteen months",
    "correctText": "I have been working on this project for eighteen months",
    "reformulationChallenge": "Dis que tu pilotes ce projet depuis janvier dernier.",
    "note": "Action commencée dans le passé et toujours vraie : present perfect + for (durée) ou since (point de départ).",
    "drillCueFr": "Je travaille sur ce projet depuis dix-huit mois.",
    "drillTargetEn": "I have been working on this project for eighteen months"
  },
  {
    "id": "seed_question_do",
    "ruleKey": "sentence_structure:question_auxiliary",
    "category": "sentence_structure",
    "faultyText": "How long you have been in this role?",
    "correctText": "How long have you been in this role?",
    "reformulationChallenge": "Pose la même question à un collègue, de manière plus informelle.",
    "note": "Dans une question, l'auxiliaire passe avant le sujet : How long have you... / Where do you...",
    "drillCueFr": "Depuis combien de temps es-tu dans ce poste ?",
    "drillTargetEn": "How long have you been in this role"
  },
  {
    "id": "seed_make_decision",
    "ruleKey": "lexical_choice:make_a_decision",
    "category": "lexical_choice",
    "faultyText": "We need to take a decision this week",
    "correctText": "We need to make a decision this week",
    "reformulationChallenge": "Dis que l'équipe doit trancher avant la fin du mois.",
    "note": "En anglais, on make a decision (et on take a break, a risk, a look).",
    "drillCueFr": "Nous devons prendre une décision cette semaine.",
    "drillTargetEn": "We need to make a decision this week"
  },
  {
    "id": "seed_while_concession",
    "ruleKey": "register:while_concession",
    "category": "register",
    "faultyText": "I understand your point but we have no time",
    "correctText": "While I understand your concern, we cannot afford to delay the release",
    "reformulationChallenge": "Exprime le même désaccord en commençant par 'Even though'.",
    "note": "While + concession permet de valider l'interlocuteur tout en tenant son cap. Un registre nettement plus professionnel que yes, but.",
    "drillCueFr": "Bien que je comprenne votre inquiétude, nous ne pouvons pas nous permettre de retarder la livraison.",
    "drillTargetEn": "While I understand your concern, we cannot afford to delay the release"
  }
];

export const WORD_BANK = [
  {
    "word": "trade-off",
    "meaningFr": "compromis, arbitrage entre deux contraintes",
    "exampleEn": "There is always a trade-off between speed and quality.",
    "cueFr": "Il y a toujours un compromis entre la vitesse et la qualité.",
    "domain": "professional"
  },
  {
    "word": "to figure out",
    "meaningFr": "comprendre, trouver la solution",
    "exampleEn": "We still need to figure out how to automate the weekly report.",
    "cueFr": "Nous devons encore trouver comment automatiser le rapport hebdomadaire.",
    "domain": "everyday"
  },
  {
    "word": "bottleneck",
    "meaningFr": "goulot d'étranglement",
    "exampleEn": "Manual validation has become the main bottleneck in our workflow.",
    "cueFr": "La validation manuelle est devenue le principal goulot d'étranglement de notre processus.",
    "domain": "professional"
  },
  {
    "word": "to weigh in on",
    "meaningFr": "donner son avis sur une décision",
    "exampleEn": "I would like the sales team to weigh in on this proposal.",
    "cueFr": "J'aimerais que l'équipe commerciale donne son avis sur cette proposition.",
    "domain": "idiomatic"
  },
  {
    "word": "to streamline",
    "meaningFr": "rationaliser, simplifier un processus",
    "exampleEn": "Our goal is to streamline onboarding for new hires.",
    "cueFr": "Notre objectif est de rationaliser l'intégration des nouvelles recrues.",
    "domain": "professional"
  },
  {
    "word": "on the same page",
    "meaningFr": "sur la même longueur d'onde",
    "exampleEn": "Let's have a quick sync to make sure everyone is on the same page.",
    "cueFr": "Faisons un point rapide pour que tout le monde soit sur la même longueur d'onde.",
    "domain": "idiomatic"
  },
  {
    "word": "to leverage",
    "meaningFr": "tirer parti de, capitaliser sur",
    "exampleEn": "We can leverage our customer data to forecast churn.",
    "cueFr": "Nous pouvons tirer parti de nos données clients pour anticiper l'attrition.",
    "domain": "professional"
  },
  {
    "word": "to roll out",
    "meaningFr": "déployer progressivement",
    "exampleEn": "We plan to roll out the new dashboard to all sites in March.",
    "cueFr": "Nous prévoyons de déployer le nouveau tableau de bord sur tous les sites en mars.",
    "domain": "professional"
  },
  {
    "word": "stakeholder",
    "meaningFr": "partie prenante",
    "exampleEn": "Every stakeholder needs to see the same numbers.",
    "cueFr": "Chaque partie prenante doit voir les mêmes chiffres.",
    "domain": "professional"
  },
  {
    "word": "to follow up",
    "meaningFr": "relancer, assurer le suivi",
    "exampleEn": "I will follow up with the vendor tomorrow morning.",
    "cueFr": "Je relancerai le fournisseur demain matin.",
    "domain": "professional"
  },
  {
    "word": "to meet a deadline",
    "meaningFr": "respecter une échéance",
    "exampleEn": "We worked all week to meet the deadline.",
    "cueFr": "Nous avons travaillé toute la semaine pour respecter l'échéance.",
    "domain": "professional"
  },
  {
    "word": "to push back",
    "meaningFr": "exprimer son désaccord, résister à une demande",
    "exampleEn": "I had to push back on the timeline because it was unrealistic.",
    "cueFr": "J'ai dû contester le calendrier parce qu'il n'était pas réaliste.",
    "domain": "idiomatic"
  },
  {
    "word": "to get buy-in",
    "meaningFr": "obtenir l'adhésion",
    "exampleEn": "We need to get buy-in from the executive team first.",
    "cueFr": "Nous devons d'abord obtenir l'adhésion du comité de direction.",
    "domain": "professional"
  },
  {
    "word": "scope creep",
    "meaningFr": "dérive du périmètre",
    "exampleEn": "Scope creep is the main reason this project is late.",
    "cueFr": "La dérive du périmètre est la principale raison du retard de ce projet.",
    "domain": "professional"
  },
  {
    "word": "to drill down",
    "meaningFr": "creuser dans le détail",
    "exampleEn": "Let's drill down into the figures for the Paris sites.",
    "cueFr": "Creusons dans le détail les chiffres des sites parisiens.",
    "domain": "professional"
  },
  {
    "word": "ballpark figure",
    "meaningFr": "ordre de grandeur",
    "exampleEn": "Can you give me a ballpark figure for the total cost?",
    "cueFr": "Peux-tu me donner un ordre de grandeur du coût total ?",
    "domain": "idiomatic"
  },
  {
    "word": "to circle back",
    "meaningFr": "revenir sur un sujet plus tard",
    "exampleEn": "Let's circle back to this point after the break.",
    "cueFr": "Revenons sur ce point après la pause.",
    "domain": "idiomatic"
  },
  {
    "word": "heads-up",
    "meaningFr": "avertissement préalable",
    "exampleEn": "Thanks for the heads-up about the schedule change.",
    "cueFr": "Merci de m'avoir prévenu du changement de planning.",
    "domain": "everyday"
  },
  {
    "word": "to touch base",
    "meaningFr": "faire un point rapide",
    "exampleEn": "I would like to touch base with you before the meeting.",
    "cueFr": "J'aimerais faire un point rapide avec toi avant la réunion.",
    "domain": "idiomatic"
  },
  {
    "word": "pain point",
    "meaningFr": "point de friction, irritant",
    "exampleEn": "Slow reporting is the biggest pain point for our managers.",
    "cueFr": "La lenteur du reporting est le principal irritant pour nos managers.",
    "domain": "professional"
  },
  {
    "word": "to ramp up",
    "meaningFr": "monter en charge",
    "exampleEn": "We need to ramp up the team before the launch.",
    "cueFr": "Nous devons faire monter l'équipe en charge avant le lancement.",
    "domain": "professional"
  },
  {
    "word": "quick win",
    "meaningFr": "gain rapide",
    "exampleEn": "Fixing the duplicate records would be a quick win.",
    "cueFr": "Corriger les doublons serait un gain rapide.",
    "domain": "professional"
  },
  {
    "word": "to double-check",
    "meaningFr": "revérifier",
    "exampleEn": "Please double-check the figures before sending the report.",
    "cueFr": "Merci de revérifier les chiffres avant d'envoyer le rapport.",
    "domain": "everyday"
  },
  {
    "word": "to bring up",
    "meaningFr": "aborder un sujet",
    "exampleEn": "She brought up an important point about data quality.",
    "cueFr": "Elle a soulevé un point important sur la qualité des données.",
    "domain": "everyday"
  },
  {
    "word": "to carry out",
    "meaningFr": "mener, réaliser",
    "exampleEn": "We carried out a full audit of the customer database.",
    "cueFr": "Nous avons mené un audit complet de la base clients.",
    "domain": "professional"
  },
  {
    "word": "to come up with",
    "meaningFr": "trouver, proposer une idée",
    "exampleEn": "Can you come up with a better solution by Monday?",
    "cueFr": "Peux-tu proposer une meilleure solution d'ici lundi ?",
    "domain": "everyday"
  },
  {
    "word": "to sort out",
    "meaningFr": "régler, démêler",
    "exampleEn": "I will sort out the access issue this afternoon.",
    "cueFr": "Je vais régler le problème d'accès cet après-midi.",
    "domain": "everyday"
  },
  {
    "word": "to look into",
    "meaningFr": "examiner, se pencher sur",
    "exampleEn": "I will look into why the numbers do not match.",
    "cueFr": "Je vais regarder pourquoi les chiffres ne correspondent pas.",
    "domain": "everyday"
  },
  {
    "word": "to set up",
    "meaningFr": "mettre en place, configurer",
    "exampleEn": "We set up a weekly review with the regional managers.",
    "cueFr": "Nous avons mis en place une revue hebdomadaire avec les responsables régionaux.",
    "domain": "everyday"
  },
  {
    "word": "to run into",
    "meaningFr": "tomber sur (un problème)",
    "exampleEn": "We ran into a problem with the data migration.",
    "cueFr": "Nous sommes tombés sur un problème avec la migration des données.",
    "domain": "everyday"
  },
  {
    "word": "to rely on",
    "meaningFr": "compter sur, s'appuyer sur",
    "exampleEn": "We rely on this report to make staffing decisions.",
    "cueFr": "Nous nous appuyons sur ce rapport pour décider des effectifs.",
    "domain": "professional"
  },
  {
    "word": "to cope with",
    "meaningFr": "faire face à",
    "exampleEn": "The team is struggling to cope with the increased workload.",
    "cueFr": "L'équipe a du mal à faire face à l'augmentation de la charge de travail.",
    "domain": "everyday"
  },
  {
    "word": "to deal with",
    "meaningFr": "traiter, gérer",
    "exampleEn": "We deal with hundreds of customer requests every day.",
    "cueFr": "Nous traitons des centaines de demandes clients chaque jour.",
    "domain": "everyday"
  },
  {
    "word": "to end up",
    "meaningFr": "finir par",
    "exampleEn": "We ended up choosing the cheaper option.",
    "cueFr": "Nous avons fini par choisir l'option la moins chère.",
    "domain": "everyday"
  },
  {
    "word": "to turn out",
    "meaningFr": "s'avérer",
    "exampleEn": "The pilot turned out to be more expensive than expected.",
    "cueFr": "Le pilote s'est avéré plus cher que prévu.",
    "domain": "everyday"
  },
  {
    "word": "to point out",
    "meaningFr": "faire remarquer",
    "exampleEn": "He pointed out that the figures were incomplete.",
    "cueFr": "Il a fait remarquer que les chiffres étaient incomplets.",
    "domain": "everyday"
  },
  {
    "word": "to back up",
    "meaningFr": "appuyer, étayer",
    "exampleEn": "Can you back up this claim with data?",
    "cueFr": "Peux-tu étayer cette affirmation avec des données ?",
    "domain": "professional"
  },
  {
    "word": "to narrow down",
    "meaningFr": "restreindre, affiner",
    "exampleEn": "We narrowed the list down to three vendors.",
    "cueFr": "Nous avons réduit la liste à trois fournisseurs.",
    "domain": "professional"
  },
  {
    "word": "to wrap up",
    "meaningFr": "conclure, finaliser",
    "exampleEn": "Let's wrap up the meeting and agree on next steps.",
    "cueFr": "Concluons la réunion et convenons des prochaines étapes.",
    "domain": "idiomatic"
  },
  {
    "word": "workload",
    "meaningFr": "charge de travail",
    "exampleEn": "The new tool should reduce the workload of the support team.",
    "cueFr": "Le nouvel outil devrait réduire la charge de travail de l'équipe support.",
    "domain": "professional"
  },
  {
    "word": "turnaround time",
    "meaningFr": "délai de traitement",
    "exampleEn": "Our average turnaround time is two days.",
    "cueFr": "Notre délai de traitement moyen est de deux jours.",
    "domain": "professional"
  },
  {
    "word": "to be in charge of",
    "meaningFr": "être responsable de",
    "exampleEn": "I am in charge of data and digital for the whole group.",
    "cueFr": "Je suis responsable de la data et du digital pour tout le groupe.",
    "domain": "professional"
  },
  {
    "word": "to take ownership of",
    "meaningFr": "s'approprier, prendre la responsabilité de",
    "exampleEn": "Each team lead must take ownership of their own KPIs.",
    "cueFr": "Chaque responsable d'équipe doit prendre en charge ses propres indicateurs.",
    "domain": "professional"
  },
  {
    "word": "to meet expectations",
    "meaningFr": "répondre aux attentes",
    "exampleEn": "The first results did not meet our expectations.",
    "cueFr": "Les premiers résultats n'ont pas répondu à nos attentes.",
    "domain": "professional"
  },
  {
    "word": "behind schedule",
    "meaningFr": "en retard sur le planning",
    "exampleEn": "We are two weeks behind schedule because of the migration.",
    "cueFr": "Nous avons deux semaines de retard à cause de la migration.",
    "domain": "professional"
  },
  {
    "word": "to keep someone in the loop",
    "meaningFr": "tenir quelqu'un informé",
    "exampleEn": "Please keep me in the loop on any change.",
    "cueFr": "Merci de me tenir informé de tout changement.",
    "domain": "idiomatic"
  },
  {
    "word": "to raise a concern",
    "meaningFr": "faire part d'une inquiétude",
    "exampleEn": "She raised a concern about data privacy.",
    "cueFr": "Elle a fait part d'une inquiétude sur la confidentialité des données.",
    "domain": "professional"
  },
  {
    "word": "rule of thumb",
    "meaningFr": "règle empirique",
    "exampleEn": "As a rule of thumb, we review each dashboard every quarter.",
    "cueFr": "En règle générale, nous revoyons chaque tableau de bord chaque trimestre.",
    "domain": "idiomatic"
  },
  {
    "word": "to make a case for",
    "meaningFr": "plaider en faveur de",
    "exampleEn": "I would like to make a case for a simpler architecture.",
    "cueFr": "J'aimerais plaider en faveur d'une architecture plus simple.",
    "domain": "professional"
  },
  {
    "word": "downside",
    "meaningFr": "inconvénient",
    "exampleEn": "The main downside is the cost of maintenance.",
    "cueFr": "Le principal inconvénient est le coût de maintenance.",
    "domain": "professional"
  },
  {
    "word": "upside",
    "meaningFr": "avantage, potentiel positif",
    "exampleEn": "The upside is that we get results within a week.",
    "cueFr": "L'avantage est que nous obtenons des résultats en une semaine.",
    "domain": "professional"
  },
  {
    "word": "to roll back",
    "meaningFr": "revenir en arrière, annuler un déploiement",
    "exampleEn": "We had to roll back the update because of a critical bug.",
    "cueFr": "Nous avons dû annuler la mise à jour à cause d'un bug critique.",
    "domain": "professional"
  },
  {
    "word": "to prioritise",
    "meaningFr": "prioriser",
    "exampleEn": "We need to prioritise the requests that affect customers.",
    "cueFr": "Nous devons prioriser les demandes qui touchent les clients.",
    "domain": "professional"
  },
  {
    "word": "to hand over",
    "meaningFr": "transmettre, passer le relais",
    "exampleEn": "I will hand over the project to Sophie next week.",
    "cueFr": "Je passerai le projet à Sophie la semaine prochaine.",
    "domain": "professional"
  },
  {
    "word": "to onboard",
    "meaningFr": "intégrer (un nouvel arrivant ou client)",
    "exampleEn": "It takes about a month to onboard a new analyst.",
    "cueFr": "Il faut environ un mois pour intégrer un nouvel analyste.",
    "domain": "professional"
  },
  {
    "word": "data-driven",
    "meaningFr": "piloté par les données",
    "exampleEn": "We want to become a more data-driven organisation.",
    "cueFr": "Nous voulons devenir une organisation davantage pilotée par les données.",
    "domain": "professional"
  },
  {
    "word": "to reach out",
    "meaningFr": "contacter, tendre la main",
    "exampleEn": "Feel free to reach out if you have any question.",
    "cueFr": "N'hésite pas à me contacter si tu as la moindre question.",
    "domain": "everyday"
  },
  {
    "word": "in the long run",
    "meaningFr": "à long terme",
    "exampleEn": "In the long run, automation will save us a lot of time.",
    "cueFr": "À long terme, l'automatisation nous fera gagner beaucoup de temps.",
    "domain": "idiomatic"
  },
  {
    "word": "to take into account",
    "meaningFr": "prendre en compte",
    "exampleEn": "We must take into account the feedback from the field teams.",
    "cueFr": "Nous devons prendre en compte les retours des équipes terrain.",
    "domain": "professional"
  },
  {
    "word": "whereas",
    "meaningFr": "alors que (contraste)",
    "exampleEn": "Sales grew by ten percent, whereas costs remained stable.",
    "cueFr": "Les ventes ont augmenté de dix pour cent, alors que les coûts sont restés stables.",
    "domain": "professional"
  }
];

export const COURSES = [
  {
    "id": "les_svo",
    "level": "B1",
    "title": "L'ossature : sujet, verbe, complément",
    "categories": [
      "sentence_structure",
      "french_transfer"
    ],
    "keywords": [
      "word_order",
      "order",
      "svo",
      "adverb"
    ],
    "introFr": "En anglais, l'ordre est presque toujours sujet, verbe, complément, puis lieu et temps. Un adverbe ne s'intercale pas entre le verbe et son complément direct, ce que le français permet.",
    "whyFr": "En français, on peut dire « Je parle très bien anglais » ou « Elle a envoyé hier le rapport ». Cette liberté n'existe pas en anglais : le complément colle au verbe.",
    "patterns": [
      {
        "wrong": "I speak very well English.",
        "right": "I speak English very well.",
        "noteFr": "Le complément direct colle au verbe."
      },
      {
        "wrong": "She sent yesterday the report.",
        "right": "She sent the report yesterday.",
        "noteFr": "Le moment se place à la fin de la phrase."
      },
      {
        "wrong": "We have always this problem.",
        "right": "We always have this problem.",
        "noteFr": "Les adverbes de fréquence se placent avant le verbe."
      }
    ],
    "exercises": [
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I send every week a report to the board.",
          "I send a report to the board every week."
        ],
        "answer": 1,
        "why": "Le complément suit le verbe ; la fréquence va à la fin."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "We have often delays on this project.",
          "We often have delays on this project."
        ],
        "answer": 1,
        "why": "L'adverbe de fréquence se place avant le verbe."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "He explained clearly the process.",
          "He explained the process clearly."
        ],
        "answer": 1,
        "why": "On ne sépare pas le verbe de son complément direct."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I like very much this approach.",
          "I like this approach very much."
        ],
        "answer": 1,
        "why": "very much se place après le complément."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "They never are late.",
          "They are never late."
        ],
        "answer": 1,
        "why": "Avec le verbe be, l'adverbe se place après lui."
      }
    ]
  },
  {
    "id": "les_want_to",
    "level": "B1",
    "title": "Vouloir, demander : I want you to...",
    "categories": [
      "reflex_pattern"
    ],
    "keywords": [
      "want",
      "need",
      "expect",
      "ask",
      "tell"
    ],
    "introFr": "Après want, need, expect, ask et tell, l'anglais n'utilise ni that ni subjonctif. On construit : personne + to + verbe. Et quand il n'y a pas de personne, want est toujours suivi de to.",
    "whyFr": "Le français dit « je veux que tu envoies » avec un subjonctif. L'anglais n'a pas cette tournure : « I want you to send ».",
    "patterns": [
      {
        "wrong": "I want that you send the file.",
        "right": "I want you to send the file.",
        "noteFr": "want + personne + to + verbe."
      },
      {
        "wrong": "I need that he validates the budget.",
        "right": "I need him to validate the budget.",
        "noteFr": "Le pronom passe en forme complément : him, her, them."
      },
      {
        "wrong": "She asked me that I join the call.",
        "right": "She asked me to join the call.",
        "noteFr": "ask et tell suivent la même règle."
      },
      {
        "wrong": "I want understand the root cause.",
        "right": "I want to understand the root cause.",
        "noteFr": "Sans personne, want est suivi de to."
      }
    ],
    "exercises": [
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I want that you review the slides.",
          "I want you to review the slides."
        ],
        "answer": 1,
        "why": "Pas de that après want : personne + to + verbe."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I want to understand the root cause.",
          "I want understand the root cause."
        ],
        "answer": 0,
        "why": "want est suivi de to avant un verbe."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "We expect the team to deliver by Friday.",
          "We expect the team deliver by Friday."
        ],
        "answer": 0,
        "why": "expect + personne + to + verbe."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "He told me that I call the client.",
          "He told me to call the client."
        ],
        "answer": 1,
        "why": "tell + personne + to + verbe pour donner une instruction."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I need them to confirm the date.",
          "I need that they confirm the date."
        ],
        "answer": 0,
        "why": "need + personne + to + verbe."
      }
    ]
  },
  {
    "id": "les_think_depends",
    "level": "B1",
    "title": "Donner son avis et nuancer : I think that, It depends on",
    "categories": [
      "reflex_pattern",
      "register"
    ],
    "keywords": [
      "think",
      "opinion",
      "depend"
    ],
    "introFr": "Trois amorces à automatiser : « I think that... » pour poser un avis, « It depends on... » pour nuancer, « I'm not sure that... » pour douter. Elles te donnent deux secondes pour construire la suite de ta phrase.",
    "whyFr": "« Pour moi, c'est une mauvaise idée » se calque en « For me is a bad idea », sans sujet. Et « dépendre de » devient « depend of ».",
    "patterns": [
      {
        "wrong": "For me is a bad idea.",
        "right": "I think that this is a bad idea.",
        "noteFr": "Toujours un sujet et un verbe."
      },
      {
        "wrong": "It depends of the budget.",
        "right": "It depends on the budget.",
        "noteFr": "depend on, jamais depend of."
      },
      {
        "wrong": "It depends if we have time.",
        "right": "It depends on whether we have time.",
        "noteFr": "Pour un oui ou non : on whether."
      }
    ],
    "exercises": [
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "It depends of the timeline.",
          "It depends on the timeline."
        ],
        "answer": 1,
        "why": "depend se construit avec on."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "It depends if we get the budget.",
          "It depends on whether we get the budget."
        ],
        "answer": 1,
        "why": "Après depend on, un oui ou non s'exprime avec whether."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "For me, is too risky.",
          "I think that it is too risky."
        ],
        "answer": 1,
        "why": "Une phrase anglaise a besoin d'un sujet et d'un verbe."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I think that we should wait.",
          "I think that we should to wait."
        ],
        "answer": 0,
        "why": "should est suivi de la base verbale, sans to."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "It depends on what the client wants.",
          "It depends of what the client wants."
        ],
        "answer": 0,
        "why": "depend on, aussi devant un mot interrogatif."
      }
    ]
  },
  {
    "id": "les_calques",
    "level": "B1",
    "title": "Calques fréquents du français",
    "categories": [
      "french_transfer",
      "preposition"
    ],
    "keywords": [
      "agree",
      "explain",
      "responsible",
      "discuss",
      "interested",
      "preposition"
    ],
    "introFr": "Certains verbes et adjectifs se construisent différemment en français et en anglais. Les erreurs ne viennent pas d'un manque de vocabulaire mais d'une traduction mot à mot de la construction.",
    "whyFr": "On dit « je suis d'accord » donc on traduit « I am agree ». On dit « discuter de » donc on traduit « discuss about ». Ces constructions sont à apprendre comme des blocs.",
    "patterns": [
      {
        "wrong": "I am agree with you.",
        "right": "I agree with you.",
        "noteFr": "agree est un verbe."
      },
      {
        "wrong": "Can you explain me the process?",
        "right": "Can you explain the process to me?",
        "noteFr": "La chose d'abord, puis to + personne."
      },
      {
        "wrong": "I am responsible of the team.",
        "right": "I am responsible for the team.",
        "noteFr": "responsible for."
      },
      {
        "wrong": "We discussed about the budget.",
        "right": "We discussed the budget.",
        "noteFr": "discuss se construit sans préposition."
      }
    ],
    "exercises": [
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I am agree with your proposal.",
          "I agree with your proposal."
        ],
        "answer": 1,
        "why": "agree est un verbe, pas un adjectif."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "Can you explain me the process?",
          "Can you explain the process to me?"
        ],
        "answer": 1,
        "why": "explain + chose + to + personne."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "She is responsible for the data team.",
          "She is responsible of the data team."
        ],
        "answer": 0,
        "why": "responsible for."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "We discussed the budget yesterday.",
          "We discussed about the budget yesterday."
        ],
        "answer": 0,
        "why": "discuss est directement suivi de son complément."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I am interested in this project.",
          "I am interested by this project."
        ],
        "answer": 0,
        "why": "interested in."
      }
    ]
  },
  {
    "id": "les_present_perfect",
    "level": "B1",
    "title": "Durée et bilan : for, since, present perfect",
    "categories": [
      "tense_aspect",
      "preposition"
    ],
    "keywords": [
      "perfect",
      "since",
      "for_since",
      "duration"
    ],
    "introFr": "Une action commencée dans le passé et toujours vraie maintenant se dit au present perfect, avec for (durée) ou since (point de départ). Avec ago ou une date passée précise, on revient au prétérit.",
    "whyFr": "En français, « je travaille ici depuis 2019 » est au présent. En anglais, le présent simple avec since est une erreur classique : « I have worked here since 2019 ».",
    "patterns": [
      {
        "wrong": "I work here since 2019.",
        "right": "I have worked here since 2019.",
        "noteFr": "since + point de départ."
      },
      {
        "wrong": "I am in this role since two years.",
        "right": "I have been in this role for two years.",
        "noteFr": "for + durée."
      },
      {
        "wrong": "She lives in Lyon since 2018.",
        "right": "She has lived in Lyon since 2018.",
        "noteFr": "Verbe d'état : present perfect simple."
      }
    ],
    "exercises": [
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I work on this project since March.",
          "I have been working on this project since March."
        ],
        "answer": 1,
        "why": "Action en cours depuis un point de départ : present perfect."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "We have launched the tool two years ago.",
          "We launched the tool two years ago."
        ],
        "answer": 1,
        "why": "ago impose le prétérit."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "I have worked here for ten years.",
          "I have worked here since ten years."
        ],
        "answer": 0,
        "why": "for introduit une durée, since un point de départ."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "He is in the company since 2020.",
          "He has been in the company since 2020."
        ],
        "answer": 1,
        "why": "be au present perfect : has been."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "How long are you in this role?",
          "How long have you been in this role?"
        ],
        "answer": 1,
        "why": "How long + present perfect pour une durée jusqu'à maintenant."
      }
    ]
  },
  {
    "id": "les_questions",
    "level": "B1",
    "title": "Poser une question : do, does, did",
    "categories": [
      "sentence_structure"
    ],
    "keywords": [
      "question",
      "auxiliary",
      "do_does"
    ],
    "introFr": "Au présent simple et au prétérit, une question se construit avec l'auxiliaire do, does ou did avant le sujet. Le verbe principal reste à la base verbale. Exception : quand who ou what est le sujet, on n'utilise pas d'auxiliaire.",
    "whyFr": "En français, on peut poser une question avec l'intonation seule : « Tu travailles où ? ». En anglais, l'auxiliaire est obligatoire : « Where do you work? ».",
    "patterns": [
      {
        "wrong": "Where you work?",
        "right": "Where do you work?",
        "noteFr": "Mot interrogatif + do + sujet + verbe."
      },
      {
        "wrong": "What means this word?",
        "right": "What does this word mean?",
        "noteFr": "Le verbe revient à la base verbale."
      },
      {
        "wrong": "Did you saw the report?",
        "right": "Did you see the report?",
        "noteFr": "Après did, base verbale."
      }
    ],
    "exercises": [
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "Where you work?",
          "Where do you work?"
        ],
        "answer": 1,
        "why": "L'auxiliaire do est obligatoire."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "Does she works here?",
          "Does she work here?"
        ],
        "answer": 1,
        "why": "Après does, base verbale sans s."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "What means this acronym?",
          "What does this acronym mean?"
        ],
        "answer": 1,
        "why": "What + does + sujet + mean."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "Did you finish the report?",
          "Did you finished the report?"
        ],
        "answer": 0,
        "why": "Après did, base verbale."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "How many people work in your team?",
          "How many people do work in your team?"
        ],
        "answer": 0,
        "why": "How many people est le sujet : pas d'auxiliaire."
      }
    ]
  },
  {
    "id": "les_concession",
    "level": "B1+",
    "title": "Nuancer et concéder : while, although, however",
    "categories": [
      "register",
      "sentence_structure"
    ],
    "keywords": [
      "concession",
      "while",
      "although",
      "however",
      "despite",
      "whereas"
    ],
    "introFr": "Pour passer de B1 à B2, remplace « yes, but » par une vraie structure de concession. Although et while ouvrent la phrase et se passent de but. However se place après un point ou un point-virgule.",
    "whyFr": "En français, « bien que... mais » est une erreur, mais « yes, but » est courant. En anglais, une seule articulation par phrase : Although X, Y.",
    "patterns": [
      {
        "wrong": "Yes, it is expensive, but it is faster.",
        "right": "While it is expensive, it is much faster.",
        "noteFr": "While + fait concédé, argument principal."
      },
      {
        "wrong": "Despite of the delay, we shipped.",
        "right": "Despite the delay, we shipped.",
        "noteFr": "Despite se construit sans of."
      },
      {
        "wrong": "Although it is late, but we continue.",
        "right": "Although it is late, we continue.",
        "noteFr": "Jamais although et but dans la même phrase."
      }
    ],
    "exercises": [
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "Despite of the cost, we signed.",
          "Despite the cost, we signed."
        ],
        "answer": 1,
        "why": "Despite est directement suivi du nom."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "Although it is expensive, but it is faster.",
          "Although it is expensive, it is faster."
        ],
        "answer": 1,
        "why": "Although remplace but."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "While I understand your concern, we cannot delay.",
          "While I understand your concern, but we cannot delay."
        ],
        "answer": 0,
        "why": "Pas de but après while."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "The tool is expensive. However, it saves time.",
          "The tool is expensive, however it saves time."
        ],
        "answer": 0,
        "why": "However s'utilise après un point, avec une virgule derrière."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "Whereas the first option is cheaper, the second one scales better.",
          "Whereas the first option is cheaper, but the second one scales better."
        ],
        "answer": 0,
        "why": "whereas porte déjà le contraste."
      }
    ]
  },
  {
    "id": "les_faux_amis",
    "level": "B1+",
    "title": "Faux amis du monde professionnel",
    "categories": [
      "lexical_choice",
      "french_transfer"
    ],
    "keywords": [
      "actually",
      "eventually",
      "false_friend",
      "lexical",
      "attend",
      "currently"
    ],
    "introFr": "Certains mots ressemblent au français mais ne veulent pas dire la même chose. Ces erreurs sont discrètes à l'écrit mais frappent vite l'oreille d'un interlocuteur anglophone.",
    "whyFr": "On reconnaît le mot, donc on lui donne le sens français : actually pour actuellement, assist pour assister à, formation pour formation.",
    "patterns": [
      {
        "wrong": "Actually, I lead a team of eighteen.",
        "right": "Currently, I lead a team of eighteen.",
        "noteFr": "actually = en fait. actuellement = currently."
      },
      {
        "wrong": "I will assist the meeting.",
        "right": "I will attend the meeting.",
        "noteFr": "assist = aider. assister à = attend."
      },
      {
        "wrong": "I have a formation next week.",
        "right": "I have a training next week.",
        "noteFr": "formation = training course."
      },
      {
        "wrong": "We need to precise the scope.",
        "right": "We need to specify the scope.",
        "noteFr": "préciser = specify."
      }
    ],
    "exercises": [
      {
        "q": "Tu veux dire « actuellement ». Quelle phrase ?",
        "options": [
          "Actually, I lead a team of eighteen.",
          "Currently, I lead a team of eighteen."
        ],
        "answer": 1,
        "why": "actuellement se dit currently."
      },
      {
        "q": "Tu veux dire « assister à une réunion ».",
        "options": [
          "I will attend the meeting.",
          "I will assist the meeting."
        ],
        "answer": 0,
        "why": "assist veut dire aider."
      },
      {
        "q": "Tu veux dire « j'ai une formation ».",
        "options": [
          "I have a training next week.",
          "I have a formation next week."
        ],
        "answer": 0,
        "why": "training pour une formation professionnelle."
      },
      {
        "q": "Tu veux dire « préciser le périmètre ».",
        "options": [
          "We need to specify the scope.",
          "We need to precise the scope."
        ],
        "answer": 0,
        "why": "precise est un adjectif, le verbe est specify."
      },
      {
        "q": "Tu veux dire « des données sensibles ».",
        "options": [
          "This is sensitive data.",
          "This is sensible data."
        ],
        "answer": 0,
        "why": "sensible veut dire raisonnable."
      }
    ]
  },
  {
    "id": "les_conditionals",
    "level": "B2",
    "title": "Hypothèses : if + would",
    "categories": [
      "sentence_structure",
      "tense_aspect",
      "register"
    ],
    "keywords": [
      "conditional",
      "if",
      "would",
      "hypothes"
    ],
    "introFr": "Hypothèse peu probable : if + prétérit, would + verbe. Hypothèse sur le passé : if + past perfect, would have + participe. Le would ne s'utilise jamais dans la partie en if.",
    "whyFr": "Le français dit « si nous retardions, nous manquerions » : même logique que l'anglais, mais l'oreille francophone a tendance à ajouter would des deux côtés.",
    "patterns": [
      {
        "wrong": "If we would delay, we would miss the window.",
        "right": "If we delayed the launch, we would miss the window.",
        "noteFr": "if + prétérit, would + base."
      },
      {
        "wrong": "If I would have known, I would have called.",
        "right": "If I had known, I would have called.",
        "noteFr": "if + past perfect, would have + participe."
      },
      {
        "wrong": "If we will have time, we do it.",
        "right": "If we have time, we will do it.",
        "noteFr": "Hypothèse probable : if + présent, will + base."
      }
    ],
    "exercises": [
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "If we would delay the launch, we would miss Q4.",
          "If we delayed the launch, we would miss Q4."
        ],
        "answer": 1,
        "why": "Pas de would après if."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "If I had known, I would have told you.",
          "If I would have known, I would have told you."
        ],
        "answer": 0,
        "why": "if + past perfect pour le passé irréel."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "If we have time, we will add this feature.",
          "If we will have time, we will add this feature."
        ],
        "answer": 0,
        "why": "Pas de will après if."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "What would you do if you were me?",
          "What would you do if you would be me?"
        ],
        "answer": 0,
        "why": "if + prétérit (were)."
      },
      {
        "q": "Quelle phrase est correcte ?",
        "options": [
          "If the data were reliable, we would automate the report.",
          "If the data would be reliable, we would automate the report."
        ],
        "answer": 0,
        "why": "were dans la proposition en if."
      }
    ]
  }
];

export const PITCH_PROMPTS = [
  {
    id: "pitch_delay",
    title: "Expliquer un retard projet",
    context: "Comité de direction",
    cueFr: "Explique en 45 à 60 secondes pourquoi la livraison du tableau de bord prend 2 semaines de retard, ce qui a déjà été sécurisé et la nouvelle date.",
    hint: "Structure : situation → cause factuelle → plan d'action → nouvelle date."
  },
  {
    id: "pitch_tradeoff",
    title: "Défendre un arbitrage data",
    context: "Réunion produit & métiers",
    cueFr: "Ton sponsor veut lancer vite avec des données partielles. Explique pourquoi tu recommandes de fiabiliser d'abord la source principale.",
    hint: "Nuance d'abord son point, puis compare risque court terme vs fiabilité long terme."
  },
  {
    id: "pitch_objection",
    title: "Répondre à une objection budget",
    context: "Sponsor finance",
    cueFr: "On te dit que l'automatisation coûte trop cher cette année. Défends le retour sur investissement en temps gagné et en erreurs évitées.",
    hint: "Utilise un exemple concret chiffré ou opérationnel."
  },
  {
    id: "pitch_align",
    title: "Aligner deux équipes en désaccord",
    context: "Management transverse",
    cueFr: "Les équipes commerciales et IT ne sont pas d'accord sur la priorité du trimestre. Propose un compromis clair en moins d'une minute.",
    hint: "Reconnais les deux besoins, propose un critère objectif et une étape suivante."
  },
  {
    id: "pitch_win",
    title: "Résumer un succès récent",
    context: "Entretien / Point mensuel",
    cueFr: "Présente une amélioration récente dont tu es fier : le problème de départ, ce que tu as changé et l'impact concret.",
    hint: "Passé simple pour le contexte et l'action, present perfect pour l'impact actuel."
  },
  {
    id: "pitch_risk",
    title: "Alerter sur un risque avant qu'il n'éclate",
    context: "Point hebdomadaire",
    cueFr: "Tu vois un risque sur la qualité des données avant une migration importante. Préviens ton manager sans alarmer inutilement, avec 2 options.",
    hint: "Conditionnel (If we..., we would...) + recommandation claire."
  },
  {
    id: "pitch_delegate",
    title: "Brief express pour un collaborateur",
    context: "Management quotidien",
    cueFr: "Demande à un collègue de préparer une analyse pour jeudi : précise ce que tu veux qu'il fasse, ce qui dépend d'une autre équipe, et la priorité.",
    hint: "Structures clés : I want you to..., It depends on..., Make sure..."
  },
  {
    id: "pitch_summary",
    title: "Synthèse de fin de réunion",
    context: "Réunion internationale",
    cueFr: "Il reste 1 minute : résume les 2 décisions prises, qui fait quoi cette semaine, et ce qu'on valide au prochain point.",
    hint: "To sum up..., We agreed to..., Next step is..."
  }
];

export function buildListeningPool() {
  const list = [];
  COURSES.forEach((c) => c.patterns.forEach((p) => list.push({ text: p.right, source: c.title })));
  REFLEX_DRILLS.forEach((d) => list.push({ text: d.drillTargetEn, source: "Structures réflexes" }));
  WORD_BANK.forEach((w) => list.push({ text: w.exampleEn, source: `Expression : ${w.word}` }));
  const seen = new Set();
  return list.filter((item) => {
    const key = item.text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
