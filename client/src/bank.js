/* ------------------------------------------------------------------ */
/* Banque de questions du bilan : chaque item a un niveau CEFR.        */
/* Format : [id, niveau, thème, question, options, index de la bonne   */
/* réponse, explication en français]. Les options sont mélangées à    */
/* l'affichage. Les niveaux sont estimés par jugement pédagogique,    */
/* pas calibrés sur une population : le bilan reste indicatif.         */
/* ------------------------------------------------------------------ */

const mk = (skill) => (row) => {
  const [id, lvl, topic, q, options, answer, why] = row;
  return { id, skill, lvl, topic, q, options, answer, why };
};

const G = mk("grammar");
const V = mk("vocabulary");

export const GRAMMAR_ITEMS = [
  ["g01", "A2", "tense", "She ___ to work by bus every day.", ["go", "goes", "going", "gone"], 1, "Présent simple : -s à la 3e personne du singulier."],
  ["g02", "A2", "structure", "There ___ three meetings tomorrow.", ["is", "are", "be", "has"], 1, "There are + pluriel."],
  ["g03", "A2", "tense", "I ___ my phone at home yesterday.", ["leave", "left", "leaved", "have left"], 1, "Passé simple irrégulier : leave, left."],
  ["g04", "A2", "quantity", "How ___ coffee do you drink?", ["many", "much", "long", "often"], 1, "coffee est indénombrable : how much."],
  ["g05", "A2", "compar", "This report is ___ than the last one.", ["more good", "better", "gooder", "best"], 1, "Comparatif irrégulier : good, better."],
  ["g06", "A2+", "tense", "We ___ lunch when the boss arrived.", ["had", "were having", "have", "are having"], 1, "Action en cours au moment d'une autre : past continuous."],
  ["g07", "A2+", "perfect", "I have lived here ___ 2019.", ["for", "since", "from", "during"], 1, "since + point de départ ; for + durée."],
  ["g08", "A2+", "modal", "You ___ park here. It is forbidden.", ["mustn't", "don't have to", "needn't", "shouldn't to"], 0, "mustn't = interdiction ; don't have to = pas obligé."],
  ["g09", "A2+", "cond", "If it rains tomorrow, we ___ inside.", ["stay", "will stay", "would stay", "stayed"], 1, "First conditional : if + présent, will + verbe."],
  ["g10", "A2+", "pattern", "She asked me ___ the file.", ["send", "to send", "that I send", "sending"], 1, "ask + personne + to + verbe."],
  ["g11", "B1", "prep", "He is very good ___ solving problems.", ["in", "at", "on", "of"], 1, "good at + -ing."],
  ["g12", "B1", "gerund", "I'm looking forward ___ you next week.", ["to see", "to seeing", "seeing", "for see"], 1, "look forward to + -ing (to est une préposition)."],
  ["g13", "B1", "gerund", "I enjoy ___ with international teams.", ["work", "to work", "working", "worked"], 2, "enjoy + -ing."],
  ["g14", "B1", "prep", "It depends ___ the budget.", ["of", "on", "from", "to"], 1, "depend on, jamais of."],
  ["g15", "B1", "perfect", "We have been waiting ___ two hours.", ["since", "for", "during", "from"], 1, "for + durée."],
  ["g16", "B1", "passive", "The report ___ yesterday by the team.", ["was finish", "was finished", "finished", "has finish"], 1, "Passif : was + participe passé."],
  ["g17", "B1", "relative", "This is the man ___ works in finance.", ["which", "who", "whose", "whom's"], 1, "who pour une personne sujet."],
  ["g18", "B1+", "tense", "The meeting ___ by the time we arrived.", ["already started", "had already started", "has already started", "was already starting"], 1, "Antériorité dans le passé : past perfect."],
  ["g19", "B1+", "gerund", "She suggested ___ the deadline.", ["to move", "moving", "move", "that to move"], 1, "suggest + -ing."],
  ["g20", "B1+", "question", "Do you know where ___?", ["is the station", "the station is", "is station", "the station does"], 1, "Question indirecte : ordre sujet-verbe."],
  ["g21", "B1+", "cond", "If I ___ more time, I would learn Spanish.", ["have", "had", "would have", "will have"], 1, "Second conditional : if + prétérit, would + verbe."],
  ["g22", "B1+", "gerund", "I'm not used ___ early.", ["to get up", "to getting up", "get up", "of getting up"], 1, "be used to + -ing."],
  ["g23", "B1+", "reported", "He said he ___ the report the day before.", ["sent", "had sent", "has sent", "was sending"], 1, "Discours rapporté : recul du temps."],
  ["g24", "B1+", "gerund", "___ tired, she finished the project.", ["Despite she was", "Despite being", "Despite to be", "Despite of being"], 1, "Despite + -ing, sans of."],
  ["g25", "B2", "cond", "I wish I ___ the answer.", ["know", "knew", "would know", "had known"], 1, "wish + prétérit pour un regret présent."],
  ["g26", "B2", "tense", "By next year, we ___ the new system.", ["will implement", "will have implemented", "are implementing", "would implement"], 1, "Futur antérieur : will have + participe."],
  ["g27", "B2", "cond", "Had I known, I ___ differently.", ["would act", "would have acted", "will act", "acted"], 1, "Third conditional inversé."],
  ["g28", "B2", "relative", "The project, ___ was delayed, is now on track.", ["that", "which", "what", "who"], 1, "Relative non définissante : which, entre virgules."],
  ["g29", "B2", "passive", "She is said ___ the best analyst in the company.", ["to be", "being", "that is", "to being"], 0, "be said to + infinitif."],
  ["g30", "B2", "structure", "I'd rather you ___ me before sending it.", ["tell", "told", "would tell", "had told"], 1, "would rather + sujet + prétérit."],
  ["g31", "B2+", "structure", "Not only ___ the deadline, but they also exceeded the budget.", ["they missed", "did they miss", "they did miss", "missed they"], 1, "Inversion après not only."],
  ["g32", "B2+", "structure", "Hardly had we started ___ the power went off.", ["when", "than", "then", "that"], 0, "hardly ... when."],
  ["g33", "B2+", "structure", "It's high time we ___ the process.", ["review", "reviewed", "will review", "are reviewing"], 1, "it's high time + prétérit."],
  ["g34", "C1", "cond", "Were it not for your help, we ___ failed.", ["would have", "would", "will have", "had"], 0, "Inversion conditionnelle : would have + participe."],
  ["g35", "C1", "structure", "The decision has yet ___ finalised.", ["to be", "being", "been", "to being"], 0, "have yet to be + participe."],
  ["g36", "C1", "structure", "She would sooner resign than ___ the proposal.", ["accept", "to accept", "accepting", "accepted"], 0, "would sooner ... than + base verbale."],
].map(G);

export const VOCAB_ITEMS = [
  ["v01", "A2", "base", "The opposite of 'cheap' is ___.", ["expensive", "early", "heavy", "quick"], 0, "cheap : bon marché ; expensive : cher."],
  ["v02", "A2", "collocation", "I need to ___ an appointment with the doctor.", ["do", "make", "take", "have"], 1, "make an appointment."],
  ["v03", "A2", "base", "A 'colleague' is someone you ___.", ["live with", "work with", "play with", "marry"], 1, "colleague : collègue."],
  ["v04", "A2", "base", "Please ___ me your phone number.", ["say", "tell", "give", "speak"], 2, "give someone something."],
  ["v05", "A2+", "base", "The flight was ___ because of the storm.", ["cancelled", "closed", "stopped", "finished"], 0, "cancel : annuler."],
  ["v06", "A2+", "base", "I didn't catch that. Could you ___, please?", ["repeat", "again say", "say twice", "redo"], 0, "Could you repeat that ?"],
  ["v07", "A2+", "base", "He is always on time. He is very ___.", ["punctual", "quickly", "early", "ready"], 0, "punctual : ponctuel."],
  ["v08", "A2+", "collocation", "Everybody can ___ a mistake.", ["do", "make", "have", "take"], 1, "make a mistake."],
  ["v09", "A2+", "base", "My boss is on ___ this week, so he is not in the office.", ["holiday", "rest", "pause", "free"], 0, "on holiday : en congés."],
  ["v10", "B1", "work", "To 'meet a deadline' means to ___.", ["finish on time", "see a person", "delay a task", "cancel a task"], 0, "deadline : date limite."],
  ["v11", "B1", "work", "We are ___ three new analysts next month.", ["hiring", "renting", "earning", "joining"], 0, "hire : embaucher."],
  ["v12", "B1", "work", "A 'raise' is an increase in your ___.", ["salary", "holidays", "working hours", "team"], 0, "raise : augmentation."],
  ["v13", "B1", "feeling", "I'm ___ about the results: they are better than expected.", ["pleased", "pleasing", "pleasant", "please"], 0, "pleased : content (adjectif en -ed)."],
  ["v14", "B1", "falsefriend", "'Actually' means ___.", ["in fact", "currently", "now", "finally"], 0, "Faux ami : actually = en fait, pas actuellement."],
  ["v15", "B1", "falsefriend", "To 'attend' a meeting means to ___ it.", ["go to", "wait for", "take care of", "cancel"], 0, "Faux ami : attend = assister à, pas attendre."],
  ["v16", "B1+", "work", "We need to ___ the problem before it gets worse.", ["tackle", "tickle", "tack", "track"], 0, "tackle a problem : s'attaquer à un problème."],
  ["v17", "B1+", "adjective", "A 'reliable' supplier is one you can ___.", ["trust", "buy", "see", "change"], 0, "reliable : fiable."],
  ["v18", "B1+", "collocation", "He didn't ___ his promise.", ["keep", "hold", "stay", "make"], 0, "keep a promise : tenir parole."],
  ["v19", "B1+", "work", "The new tool will ___ our workload.", ["reduce", "rise", "raise", "remove"], 0, "reduce : réduire ; raise/rise : traps."],
  ["v20", "B1+", "work", "A 'drawback' is a ___ of something.", ["disadvantage", "benefit", "feature", "price"], 0, "drawback : inconvénient."],
  ["v21", "B1+", "phrasal", "To 'run out of' something means to ___.", ["have none left", "escape from it", "manage it", "exercise"], 0, "run out of : ne plus en avoir."],
  ["v22", "B2", "work", "The negotiation reached a ___: neither side would move.", ["deadlock", "handshake", "headline", "benchmark"], 0, "deadlock : impasse."],
  ["v23", "B2", "work", "To 'streamline' a process means to ___.", ["make it simpler and more efficient", "stop it", "document it", "outsource it"], 0, "streamline : rationaliser."],
  ["v24", "B2", "work", "Sales have ___ since the campaign: they have doubled.", ["soared", "slumped", "stalled", "dipped"], 0, "soar : monter en flèche."],
  ["v25", "B2", "verb", "To 'overlook' a detail means to ___ it.", ["fail to notice", "examine closely", "correct", "emphasise"], 0, "overlook : négliger, ne pas voir."],
  ["v26", "B2", "work", "A 'stakeholder' is ___.", ["someone with an interest in a project", "only an investor", "a meeting chair", "a deadline"], 0, "stakeholder : partie prenante."],
  ["v27", "B2+", "verb", "To 'mitigate' a risk means to ___ it.", ["reduce its impact", "ignore it", "transfer it", "measure it"], 0, "mitigate : atténuer."],
  ["v28", "B2+", "adjective", "A 'seamless' integration is one that is ___.", ["smooth and without disruption", "very expensive", "partly finished", "temporary"], 0, "seamless : sans rupture."],
  ["v29", "C1", "verb", "To 'leverage' our data means to ___ it.", ["use it to advantage", "store it", "sell it", "hide it"], 0, "leverage : tirer parti de."],
  ["v30", "C1", "verb", "A regulator will 'scrutinise' a merger, meaning it will ___ it.", ["examine it very carefully", "approve it quickly", "announce it", "fund it"], 0, "scrutinise : examiner de près."],
].map(V);

/* Écoute : chaque item est une courte phrase lue à voix haute (replay limité). */
const L = (row) => {
  const [id, lvl, text, q, options, answer, why] = row;
  return { id, skill: "comprehension", lvl, topic: "listening", audio: text, q, options, answer, why };
};

export const LISTENING_ITEMS = [
  ["l01", "A2", "The meeting starts at half past nine in room twelve.", "When does the meeting start?", ["9:00", "9:30", "10:30", "12:00"], 1, "half past nine = 9h30."],
  ["l02", "A2", "Can I have a coffee with milk, please? No sugar.", "What does the person want?", ["Coffee with milk and sugar", "Coffee with milk, no sugar", "Black coffee", "Tea with milk"], 1, "No sugar : sans sucre."],
  ["l03", "A2", "My train is delayed by twenty minutes, so I will be a bit late.", "Why will the person be late?", ["The train is delayed", "The car broke down", "They overslept", "There is traffic"], 0, "delayed : en retard."],
  ["l04", "A2+", "I was going to call you yesterday, but I got stuck in a meeting that lasted all afternoon.", "Why didn't he call?", ["He forgot", "He was in a long meeting", "He was ill", "He lost the number"], 1, "stuck in a meeting : coincé en réunion."],
  ["l05", "A2+", "Could you send me the figures by Thursday? Friday would be too late for the board.", "When is the deadline?", ["Wednesday", "Thursday", "Friday", "Monday"], 1, "by Thursday : au plus tard jeudi."],
  ["l06", "A2+", "We used to have a small office downtown, but we moved to the suburbs last year.", "Where is the office now?", ["Downtown", "In the suburbs", "Abroad", "At home"], 1, "used to : habitude passée."],
  ["l07", "B1", "I'd like to reschedule our call. Something urgent has come up, so would Tuesday morning work for you instead?", "What does the speaker want?", ["Cancel the call", "Move the call to Tuesday morning", "Make the call shorter", "Invite more people"], 1, "reschedule : reporter, déplacer."],
  ["l08", "B1", "The project was supposed to finish in June, but we are two months behind because the supplier delivered late.", "When is the project now expected to finish?", ["June", "July", "August", "October"], 2, "two months behind : deux mois de retard."],
  ["l09", "B1", "If you take the A16, you will save about twenty minutes, but there is a toll, so it depends how much you value your time.", "What is true about the A16?", ["It is slower and free", "It is faster but costs money", "It is closed", "It is cheaper and faster"], 1, "toll : péage."],
  ["l10", "B1", "Honestly, I would rather work from home two days a week than every day, because I miss talking to the team.", "What does the speaker prefer?", ["Five days at home", "Two days at home", "Never at home", "Only the office"], 1, "would rather : préférer."],
  ["l11", "B1+", "Sales have not dropped as much as we feared. They are down five percent, whereas the forecast said fifteen.", "What happened to sales?", ["They fell by 15%", "They fell by 5%", "They rose by 5%", "They did not change"], 1, "whereas : alors que."],
  ["l12", "B1+", "I wouldn't say the launch failed; it just didn't reach the numbers we had hoped for.", "What does the speaker think of the launch?", ["It was a failure", "It was disappointing but not a failure", "It was a great success", "Nobody noticed it"], 1, "I wouldn't say : je ne dirais pas que."],
  ["l13", "B1+", "By the time the client called, we had already sent the revised quote, so there was nothing left to discuss.", "When was the revised quote sent?", ["Before the call", "During the call", "After the call", "It was never sent"], 0, "by the time + past perfect."],
  ["l14", "B1+", "Would you mind giving me a hand with this report? I can't seem to get the totals to match.", "What is the problem?", ["The totals do not match", "The report is late", "He lost the file", "He does not speak English"], 0, "give a hand : donner un coup de main."],
  ["l15", "B2", "The thing is, we could hire two juniors for the price of one senior, but then we would spend months training them, so it is not as cheap as it looks.", "What is the speaker's point?", ["Juniors are clearly cheaper", "Juniors seem cheaper but cost training time", "Seniors are too expensive", "They should hire nobody"], 1, "not as cheap as it looks : moins avantageux qu'il n'y paraît."],
  ["l16", "B2", "Far from being a disaster, the merger turned out to be the best thing that happened to us.", "What does the speaker think of the merger?", ["It was a disaster", "It was very positive", "It was cancelled", "It is unclear"], 1, "far from being : loin d'être."],
  ["l17", "B2", "I'm not saying the plan is wrong; I'm saying we haven't tested it, and if it goes badly, we won't have a plan B.", "What is the main concern?", ["The plan is wrong", "No testing and no backup plan", "It costs too much", "Nobody leads it"], 1, "plan B : solution de repli."],
  ["l18", "B2", "Had we known the supplier was going bankrupt, we would never have signed the contract.", "What is true?", ["They knew about the bankruptcy", "They did not know about it", "They cancelled the contract", "They signed knowingly"], 1, "Had we known = if we had known."],
  ["l19", "B2+", "While I take your point about timing, I'd argue that rushing the release would do more harm than good, particularly given the state of the test environment.", "What is the speaker's position?", ["Release immediately", "Do not rush the release", "Cancel the project", "No opinion"], 1, "do more harm than good : faire plus de mal que de bien."],
  ["l20", "B2+", "Under no circumstances should the data leave the building; that is non-negotiable.", "What is the rule about the data?", ["It may leave with approval", "It must never leave", "It may leave at night", "It may leave if encrypted"], 1, "under no circumstances : en aucun cas."],
  ["l21", "C1", "It is not so much that the team lacks skills as that they lack direction.", "What is missing in the team?", ["Skills", "Direction", "Time", "Budget"], 1, "not so much X as Y : moins X que Y."],
  ["l22", "C1", "Notwithstanding the delays, the client has opted to renew, which tells you something about the relationship.", "What did the client do?", ["Left because of delays", "Renewed despite delays", "Asked for a refund", "Did not answer"], 1, "notwithstanding : malgré."],
].map(L);

export const SECTIONS = [
  { id: "grammar", label: "Grammaire", items: GRAMMAR_ITEMS, minutes: 4, hint: "Choisir la bonne forme" },
  { id: "vocabulary", label: "Vocabulaire", items: VOCAB_ITEMS, minutes: 3, hint: "Mots, faux amis, collocations" },
  { id: "listening", label: "Écoute", items: LISTENING_ITEMS, minutes: 5, hint: "Comprendre de l'anglais parlé" },
];

/* Tâches orales du bilan, de plus en plus exigeantes. */
export const SPEAKING_TASKS = [
  { title: "Te présenter", hint: "Ton travail, ta journée type", prompt: "Please introduce yourself: who you are, what you do, and what a typical day looks like for you." },
  { title: "Raconter hier", hint: "Le passé, sans te préparer", prompt: "Tell me what you did yesterday, from the morning until the evening." },
  { title: "Donner ton avis", hint: "Défendre une idée, nuancer", prompt: "Do you think working from home is better than working in the office? Give your opinion and explain why." },
  { title: "Imaginer une situation", hint: "Si tu devais choisir, que ferais-tu ?", prompt: "Imagine you could change one thing in your company tomorrow. What would you change, and what could go wrong?" },
  { title: "Résoudre un problème", hint: "Expliquer, proposer, convaincre", prompt: "A key client is unhappy because a delivery is two weeks late. Explain what you would say to the client and what you would do to fix it." },
];
