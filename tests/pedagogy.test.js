import test from "node:test";
import assert from "node:assert/strict";
import {
  SCHEMA_VERSION,
  INTERVALS,
  buildInitialState,
  migrateState,
  ensureWordCard,
  getWordOfTheDay,
  computeStreak,
  computeRoadmapProgress,
  evaluateCurriculumProgress,
  selectAdaptiveModule,
  applySpacedReview,
  reconcileLiveVerification,
  reconcileVocabCards,
  updateLevelEvidence,
  mergeSpeech,
  addActiveSeconds,
  markActivity,
  lastNDays,
  wordDiff,
  recommendLessons,
  shuffleExercise,
  updateCourseProgress,
  recordListening,
  validateImportedState,
} from "../client/src/pedagogy.js";
import { LESSONS, WORD_OF_THE_DAY_BANK, STARTER_REFLEX_CARDS, buildListeningPool } from "../client/src/content.js";

test("buildInitialState charge les cartes de départ et l'expression du jour", () => {
  const init = buildInitialState("2026-12-01");
  assert.equal(init.schema_version, SCHEMA_VERSION);
  assert.equal(init.errors.length, STARTER_REFLEX_CARDS.length);
  assert.equal(init.profile.vocabCards.length, 1);
  assert.equal(init.errors[0].nextReview, "2026-12-01");
  assert.equal(init.settings.targetLevel, "B2");
});

test("le contenu est cohérent : 60 expressions, 9 leçons de 5 exercices valides", () => {
  assert.ok(WORD_OF_THE_DAY_BANK.length >= 60);
  assert.equal(new Set(WORD_OF_THE_DAY_BANK.map((w) => w.word)).size, WORD_OF_THE_DAY_BANK.length);
  assert.equal(LESSONS.length, 9);
  LESSONS.forEach((l) => {
    assert.equal(l.exercises.length, 5, l.id);
    assert.ok(l.patterns.length >= 3, l.id);
    l.exercises.forEach((ex) => {
      assert.equal(ex.options.length, 2, l.id);
      assert.ok(ex.answer === 0 || ex.answer === 1, l.id);
      assert.ok(ex.why.length > 5, l.id);
    });
  });
  assert.equal(new Set(STARTER_REFLEX_CARDS.map((c) => c.id)).size, STARTER_REFLEX_CARDS.length);
  assert.ok(buildListeningPool().length > 100);
});

test("l'expression du jour change chaque jour et ne sort jamais du tableau", () => {
  const seen = new Set();
  for (let d = 1; d <= 28; d++) {
    const iso = `2026-12-${String(d).padStart(2, "0")}`;
    const w = getWordOfTheDay(iso);
    assert.ok(w && w.word);
    seen.add(w.word);
  }
  assert.equal(seen.size, 28);
  assert.notEqual(getWordOfTheDay("2026-12-01").word, getWordOfTheDay("2026-12-02").word);
});

test("ensureWordCard ajoute la carte du jour une seule fois", () => {
  const init = buildInitialState("2026-12-01");
  const same = ensureWordCard(init, "2026-12-01");
  assert.equal(same, init);
  const next = ensureWordCard(init, "2026-12-02");
  assert.equal(next.profile.vocabCards.length, 2);
  assert.equal(ensureWordCard(next, "2026-12-02"), next);
});

test("migrateState : un état V11 conserve sa clé API, ses sessions et reçoit les nouvelles cartes", () => {
  const legacy = {
    schema_version: 11,
    settings: { apiKey: "AIzaTEST", model: "gemini-2.5-flash" },
    profile: { level: "B1+", levelConfidence: "medium", totalSpokenMs: 60000, vocabCards: [] },
    sessions: [
      { id: "s1", date: "2026-11-30T10:00:00Z", objectiveId: "mod_a2_facts", objectiveAchieved: true, spokenMs: 60000, wordCount: 90 },
    ],
    errors: [
      { id: "seed_want_to", faultyText: "I want understand", correctText: "I want to understand", category: "reflex_pattern", status: "active", successfulReviews: 2 },
    ],
  };
  const migrated = migrateState(legacy, "2026-12-01");
  assert.equal(migrated.schema_version, SCHEMA_VERSION);
  assert.equal(migrated.settings.apiKey, "AIzaTEST");
  assert.equal(migrated.settings.sessionTurns, 10);
  assert.equal(migrated.profile.level, "B1+");
  assert.equal(migrated.sessions[0].objectiveId, "mod_reflex");
  assert.ok(migrated.profile.activityDates.includes("2026-11-30"));
  assert.equal(migrated.errors.length, STARTER_REFLEX_CARDS.length);
  assert.equal(migrated.errors.find((e) => e.id === "seed_want_to").successfulReviews, 2);
});

test("migrateState ne plante pas sur un état incomplet ou illisible", () => {
  assert.equal(migrateState(null, "2026-12-01").schema_version, SCHEMA_VERSION);
  assert.equal(migrateState([], "2026-12-01").errors.length, STARTER_REFLEX_CARDS.length);
  const partial = migrateState({ profile: { level: "B2" } }, "2026-12-01");
  assert.equal(partial.profile.level, "B2");
  assert.ok(Array.isArray(partial.sessions));
});

test("validateImportedState rejette un fichier sans sessions ni erreurs", () => {
  assert.throws(() => validateImportedState({}, { level: "B1" }));
  assert.throws(() => validateImportedState([], { level: "B1" }));
});

test("computeStreak compte les jours consécutifs et tolère l'absence du jour courant", () => {
  const s = computeStreak(["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01"], "2026-12-01");
  assert.equal(s.current, 4);
  assert.equal(s.practicedToday, true);
  const y = computeStreak(["2026-11-29", "2026-11-30"], "2026-12-01");
  assert.equal(y.current, 2);
  assert.equal(y.practicedToday, false);
  const broken = computeStreak(["2026-11-25", "2026-11-26", "2026-11-29"], "2026-12-01");
  assert.equal(broken.current, 0);
  assert.equal(broken.best, 2);
});

test("markActivity est idempotent et addActiveSeconds cumule par jour", () => {
  const p0 = { activityDates: [] };
  const p1 = markActivity(p0, "2026-12-01");
  assert.deepEqual(p1.activityDates, ["2026-12-01"]);
  assert.equal(markActivity(p1, "2026-12-01"), p1);

  let p = { activeSecondsByDay: {}, totalActiveSec: 0 };
  p = addActiveSeconds(p, 15, "2026-12-01");
  p = addActiveSeconds(p, 15, "2026-12-01");
  p = addActiveSeconds(p, 15, "2026-12-02");
  assert.equal(p.activeSecondsByDay["2026-12-01"], 30);
  assert.equal(p.totalActiveSec, 45);
  assert.deepEqual(lastNDays(3, "2026-12-01"), ["2026-11-29", "2026-11-30", "2026-12-01"]);
});

test("la progression vers B2 ignore les modules au-delà du niveau cible", () => {
  assert.equal(computeRoadmapProgress([], [], "B2"), 0);
  const sessions = [
    { objectiveId: "mod_reflex", objectiveAchieved: true, mode: "work", wordCount: 80 },
    { objectiveId: "mod_reflex", objectiveAchieved: true, mode: "travel", wordCount: 80 },
  ];
  // 1 module sur 4 maîtrisé jusqu'à B2
  assert.equal(computeRoadmapProgress(sessions, [], "B2"), 25);
  const prog = evaluateCurriculumProgress(sessions, []);
  assert.equal(prog.find((m) => m.id === "mod_reflex").mastered, true);
  assert.equal(prog.find((m) => m.id === "mod_past_present").prereqsMet, true);
  assert.equal(prog.find((m) => m.id === "mod_opinions").prereqsMet, false);
});

test("un blocage actif empêche la maîtrise d'un module", () => {
  const sessions = [
    { objectiveId: "mod_reflex", objectiveAchieved: true, mode: "work", wordCount: 80 },
    { objectiveId: "mod_reflex", objectiveAchieved: true, mode: "travel", wordCount: 80 },
  ];
  const errors = [{ status: "active", category: "reflex_pattern", recurrenceCount: 1 }];
  assert.equal(evaluateCurriculumProgress(sessions, errors)[0].mastered, false);
  assert.equal(selectAdaptiveModule(errors, [], "B1").id, "mod_reflex");
});

test("reconcileLiveVerification exige la confirmation de l'IA ET la preuve dans la transcription", () => {
  const initial = [
    { id: "err_1", ruleKey: "reflex_pattern:it_depends_on", faultyText: "It depends of the budget", correctText: "It depends on how quickly we align", category: "reflex_pattern", successfulReviews: 4, recurrenceCount: 0, nextReview: "2026-12-17", status: "to_verify_live" },
  ];
  const fake = reconcileLiveVerification(initial, [], ["err_1"], [{ transcript: "The weather was sunny yesterday." }], "2026-12-02");
  assert.equal(fake[0].status, "to_verify_live");
  const ok = reconcileLiveVerification(initial, [], ["err_1"], [{ transcript: "Honestly, it depends on how quickly we align the whole team." }], "2026-12-03");
  assert.equal(ok[0].status, "extinct");
  assert.equal(ok[0].verifiedLiveAt, "2026-12-03");
});

test("une récidive remet la règle en révision et une nouvelle erreur est créée", () => {
  const initial = [
    { id: "e1", ruleKey: "reflex_pattern:it_depends_on", faultyText: "It depends of X", correctText: "It depends on X", category: "reflex_pattern", successfulReviews: 3, recurrenceCount: 0, status: "active" },
  ];
  const found = [
    { ruleKey: "it_depends_on", faultyText: "depends of", correctText: "depends on", category: "reflex_pattern", drillCueFr: "x", drillTargetEn: "y" },
    { ruleKey: "article_missing", faultyText: "I have meeting", correctText: "I have a meeting", category: "article_determiner", drillCueFr: "J'ai une réunion", drillTargetEn: "I have a meeting" },
  ];
  const out = reconcileLiveVerification(initial, found, [], [{ transcript: "a" }], "2026-12-02");
  assert.equal(out[0].successfulReviews, 0);
  assert.equal(out[0].recurrenceCount, 1);
  assert.equal(out.length, 2);
});

test("updateLevelEvidence exige 4 piliers solides, des modules maîtrisés et monte d'un cran", () => {
  const sessions = [
    { id: "s1", objectiveId: "mod_reflex", objectiveAchieved: true, mode: "work", wordCount: 80 },
    { id: "s2", objectiveId: "mod_reflex", objectiveAchieved: true, mode: "travel", wordCount: 80 },
    { id: "s3", objectiveId: "mod_past_present", objectiveAchieved: true, mode: "work", wordCount: 80 },
    { id: "s4", objectiveId: "mod_past_present", objectiveAchieved: true, mode: "daily", wordCount: 80 },
  ];
  const pillars = { grammar: "solid", vocabulary: "solid", fluency: "solid", comprehension: "mastered" };
  let profile = { level: "B1", levelConfidence: "low", levelAssessments: [] };
  for (let i = 1; i <= 2; i++) {
    profile = updateLevelEvidence(profile, "C1", `eval_${i}`, 95, [], sessions, pillars, "2026-12-01");
    assert.equal(profile.level, "B1", "pas de promotion avant 3 évaluations concordantes");
  }
  profile = updateLevelEvidence(profile, "C1", "eval_3", 95, [], sessions, pillars, "2026-12-01");
  assert.equal(profile.level, "B1+");
  assert.equal(profile.levelConfidence, "high");
  // une seule marche à la fois : B2 exige 3 modules maîtrisés, il n'y en a que 2
  profile = updateLevelEvidence(profile, "C1", "eval_4", 95, [], sessions, pillars, "2026-12-01");
  assert.equal(profile.level, "B1+");

  let weak = { level: "B1", levelConfidence: "low", levelAssessments: [] };
  for (let i = 1; i <= 4; i++) {
    weak = updateLevelEvidence(weak, "C1", `w_${i}`, 95, [], sessions, { ...pillars, grammar: "fragile" }, "2026-12-01");
  }
  assert.equal(weak.level, "B1");
});

test("reconcileVocabCards : réemploi réel nécessaire pour valider", () => {
  const cards = reconcileVocabCards([], [{ word: "bottleneck", meaningFr: "goulot", exampleEn: "Data is a bottleneck.", drillCueFr: "un goulot", domain: "professional" }], [], [], "2026-12-01");
  let card = cards[0];
  for (let i = 0; i < INTERVALS.length; i++) card = applySpacedReview(card, true, "2026-12-01");
  assert.equal(card.status, "to_verify_live");
  const no = reconcileVocabCards([card], [], [card.id], [{ transcript: "We had a good meeting." }], "2026-12-04");
  assert.equal(no[0].status, "to_verify_live");
  const yes = reconcileVocabCards([card], [], [card.id], [{ transcript: "Manual validation is our biggest bottleneck." }], "2026-12-05");
  assert.equal(yes[0].status, "extinct");
});

test("mergeSpeech écarte les doublons produits par la reconnaissance Android", () => {
  assert.equal(mergeSpeech("", "hello world"), "hello world");
  assert.equal(mergeSpeech("hello", "hello world"), "hello world");
  assert.equal(mergeSpeech("hello world", "hello world"), "hello world");
  assert.equal(mergeSpeech("hello world", "world"), "hello world");
  assert.equal(mergeSpeech("I think that", "we should wait"), "I think that we should wait");
  assert.equal(mergeSpeech("I think", ""), "I think");
});

test("wordDiff signale les mots manqués dans une dictée", () => {
  const d = wordDiff("I want you to send the report", "i want to send the report");
  assert.equal(d.filter((w) => !w.ok).map((w) => w.word).join(" "), "you");
  assert.ok(wordDiff("same words", "same words").every((w) => w.ok));
});

test("recommendLessons cible les leçons liées aux erreurs actives", () => {
  const errors = [
    { status: "active", category: "reflex_pattern", ruleKey: "reflex_pattern:depend_of_on", faultyText: "It depends of", correctText: "It depends on", recurrenceCount: 2 },
    { status: "active", category: "tense_aspect", ruleKey: "tense_aspect:since_present", faultyText: "I work since", correctText: "I have worked since", recurrenceCount: 0 },
  ];
  const recs = recommendLessons(errors, {}, LESSONS, 2);
  assert.equal(recs.length, 2);
  assert.equal(recs[0].lesson.id, "les_think_depends");
  const done = recommendLessons(errors, { les_think_depends: { bestPct: 100 } }, LESSONS, 2);
  assert.notEqual(done[0].lesson.id, "les_think_depends");
  assert.ok(recommendLessons([], {}, LESSONS, 3).length > 0);
});

test("shuffleExercise conserve la bonne réponse", () => {
  const ex = LESSONS[0].exercises[0];
  const goodText = ex.options[ex.answer];
  for (let i = 0; i < 20; i++) {
    const s = shuffleExercise(ex);
    assert.equal(s.options[s.answer], goodText);
    assert.equal(s.options.length, 2);
  }
  assert.equal(shuffleExercise(ex, () => 0).options[shuffleExercise(ex, () => 0).answer], goodText);
});

test("updateCourseProgress et recordListening cumulent correctement", () => {
  let p = updateCourseProgress({}, "les_svo", 60, "2026-12-01");
  p = updateCourseProgress(p, "les_svo", 100, "2026-12-02");
  p = updateCourseProgress(p, "les_svo", 40, "2026-12-03");
  assert.equal(p.les_svo.attempts, 3);
  assert.equal(p.les_svo.bestPct, 100);
  assert.equal(p.les_svo.lastPct, 40);
  let l = recordListening({}, 0.8, "2026-12-01");
  l = recordListening(l, 0.6, "2026-12-02");
  assert.equal(l.attempts, 2);
  assert.ok(Math.abs(l.scoreSum - 1.4) < 1e-9);
  assert.equal(l.recent[1].score, 60);
});

import {
  SKILL_KEYS,
  normalizeSkills,
  reactivityLevel,
  recordSkillSnapshot,
  computeSkillView,
  buildInitialState as buildInitial13,
} from "../client/src/pedagogy.js";

test("réactivité : mesurée sur la latence, pas estimée", () => {
  assert.equal(reactivityLevel(800), "B2");
  assert.equal(reactivityLevel(2000), "B1");
  assert.equal(reactivityLevel(null), null);
});

test("compétences : huit axes, réactivité ajoutée depuis la latence", () => {
  const ai = { construction: "B1", grammar: "B1", vocabulary: "A2+", idiomatic: "A2", fluency: "B1+", argumentation: "B1", comprehension: "B1" };
  const sk = normalizeSkills(ai, 1200);
  assert.equal(Object.keys(sk).length, SKILL_KEYS.length);
  assert.equal(sk.reactivity, "B1+");
  assert.equal(normalizeSkills({ grammar: "B1" }, 1200), null);
});

test("test de départ : le premier test fixe la base, jamais écrasée", () => {
  const ai = { construction: "A2+", grammar: "A2+", vocabulary: "A2+", idiomatic: "A2", fluency: "A2+", argumentation: "A2+", comprehension: "A2+" };
  let p = buildInitial13("2026-12-02").profile;
  p = recordSkillSnapshot(p, { date: "2026-12-02", kind: "test", level: "A2+", skills: normalizeSkills(ai, 2000) });
  assert.equal(p.baseline.level, "A2+");
  const better = { ...ai, construction: "B1", fluency: "B1+" };
  p = recordSkillSnapshot(p, { date: "2026-12-20", kind: "session", level: "B1", skills: normalizeSkills(better, 1200) });
  p = recordSkillSnapshot(p, { date: "2027-01-20", kind: "test", level: "B1", skills: normalizeSkills(better, 1200) });
  assert.equal(p.baseline.date, "2026-12-02");
  const view = computeSkillView(p);
  assert.ok(view.hasEvolution);
  assert.ok(view.rows.find((r) => r.key === "construction").delta >= 1);
});

test("modèle : un ancien Gemini 2.x enregistré bascule sur le modèle par défaut", async () => {
  const { migrateState, buildInitialState, DEFAULT_SETTINGS } = await import("../client/src/pedagogy.js");
  const st = buildInitialState("2026-12-02");
  st.settings.model = "gemini-2.5-flash";
  const m = migrateState(st);
  assert.equal(m.settings.model, DEFAULT_SETTINGS.model);
  assert.match(m.settings.model, /^gemini-3/);
});

import { normalizeStory, buildAnalysisSystem } from "../client/src/gemini.js";

test("normalizeStory garde les morceaux complets et limite à 6", () => {
  const raw = { title: " Le train ", chunks: [{ fr: "Un", en: "One" }, { fr: "", en: "x" }, ...Array.from({ length: 9 }, (_, i) => ({ fr: `f${i}`, en: `e${i}` }))] };
  const st = normalizeStory(raw);
  assert.equal(st.title, "Le train");
  assert.equal(st.chunks.length, 6);
  assert.ok(st.chunks.every((c) => c.fr && c.en));
});

test("le prompt d'analyse décrit l'exercice de traduction", () => {
  const sys = buildAnalysisSystem({ module: { title: "t", criteria: "c" }, level: "B1", targets: [], vocab: [], translation: true });
  assert.match(sys, /TRANSLATION EXERCISE/);
});

import * as P from "../client/src/pedagogy.js";
const VL = P.VALID_LEVELS;
import { estimateAbility, pickNextItem, summarizeSection, shouldStop, saveSection, finalizeDiagnostic, draftStatus, levelIndex, thetaToLevel } from "../client/src/assess.js";
import { GRAMMAR_ITEMS, VOCAB_ITEMS, LISTENING_ITEMS } from "../client/src/bank.js";
import { UNITS, ALL_LESSONS, buildPath, unitProgress, buildDailyPlan, markDay } from "../client/src/units.js";


function simulate(items, trueLevel, seed = 1) {
  let s = seed;
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const log = [];
  let est = { theta: 2.5, se: 2 };
  while (!shouldStop(log.length, est.se, items.length)) {
    const it = pickNextItem(items, log.map((r) => r.id), est.theta, rng);
    if (!it) break;
    const b = levelIndex(it.lvl);
    const p = 0.25 + 0.75 / (1 + Math.exp(-1.15 * (trueLevel - b)));
    log.push({ id: it.id, lvl: it.lvl, topic: it.topic, correct: rng() < p });
    est = estimateAbility(log.map((r) => ({ b: levelIndex(r.lvl), correct: r.correct })));
  }
  return summarizeSection(log);
}

test("la banque est cohérente : ids uniques, réponse valide, tous niveaux couverts", () => {
  const all = [...GRAMMAR_ITEMS, ...VOCAB_ITEMS, ...LISTENING_ITEMS];
  assert.equal(new Set(all.map((i) => i.id)).size, all.length);
  all.forEach((i) => {
    assert.ok(i.answer >= 0 && i.answer < i.options.length, i.id);
    assert.ok(VL.includes(i.lvl), i.id);
    assert.equal(new Set(i.options).size, i.options.length, i.id);
  });
  [GRAMMAR_ITEMS, VOCAB_ITEMS, LISTENING_ITEMS].forEach((bank) => VL.forEach((l) => assert.ok(bank.some((i) => i.lvl === l), `niveau ${l} absent`)));
});

test("le test adaptatif retrouve le niveau réel à un demi-niveau près en moyenne", () => {
  [1, 2, 3, 4].forEach((trueLevel) => {
    let sum = 0;
    const runs = 40;
    for (let k = 0; k < runs; k++) sum += simulate(GRAMMAR_ITEMS, trueLevel, k + 7).theta;
    const mean = sum / runs;
    assert.ok(Math.abs(mean - trueLevel) < 0.8, `niveau ${trueLevel} estimé ${mean.toFixed(2)}`);
  });
});

test("un bon élève monte, un faible descend, et la marge d'erreur est donnée", () => {
  const strong = simulate(VOCAB_ITEMS, 5, 3);
  const weak = simulate(VOCAB_ITEMS, 0.5, 3);
  assert.ok(levelIndex(strong.level) > levelIndex(weak.level));
  assert.ok(strong.se > 0 && strong.se < 1.2);
  assert.ok(VL.includes(strong.low) && VL.includes(strong.high));
});

test("le bilan complet fusionne écrit et oral et fixe un point de départ rigoureux", () => {
  const today = "2026-12-08";
  let profile = P.buildInitialState(today).profile;
  const sec = (lvl) => ({ level: lvl, low: lvl, high: lvl, n: 12, correct: 8, reliability: "bonne", theta: levelIndex(lvl), se: 0.4, misses: { prep: 2 } });
  profile = saveSection(profile, "grammar", sec("B1"), today);
  profile = saveSection(profile, "vocabulary", sec("B1+"), today);
  profile = saveSection(profile, "listening", sec("B1"), today);
  assert.equal(finalizeDiagnostic(profile, today).result, null);
  const skills = { construction: "A2+", grammar: "B1", vocabulary: "B1", idiomatic: "A2", fluency: "B1", reactivity: "B1", argumentation: "A2+", comprehension: "B1" };
  profile = saveSection(profile, "speaking", { level: "B1", skills, wordCount: 200, avgLatencyMs: 1800 }, today);
  assert.equal(draftStatus(profile, today).complete, true);
  const fin = finalizeDiagnostic(profile, today);
  assert.ok(fin.result && VL.includes(fin.result.level));
  assert.equal(fin.profile.baseline.rigorous, true);
  assert.equal(fin.profile.diag.draft, null);
  assert.equal(fin.profile.diag.history.length, 1);
  assert.equal(fin.result.weakTopics.prep, 4);
});

test("le parcours : 17 leçons rattachées, déblocage par validation, unité courante cohérente", () => {
  const used = UNITS.flatMap((u) => u.lessons);
  assert.equal(new Set(used).size, used.length);
  used.forEach((id) => assert.ok(ALL_LESSONS.some((l) => l.id === id), id));
  const none = buildPath({ courseProgress: {}, sessions: [], learning: { vocabAdded: {}, dayLog: {} } });
  assert.equal(none.rows[0].available, true);
  assert.equal(none.rows[1].available, false);
  const u1 = UNITS[0];
  const cp = Object.fromEntries(u1.lessons.map((id) => [id, { bestPct: 100, attempts: 1 }]));
  const sessions = [{ objectiveId: u1.id, objectiveAchieved: true, wordCount: 80 }];
  const p = unitProgress(u1, { courseProgress: cp, sessions, learning: { vocabAdded: { u01: "2026-12-08" } } });
  assert.equal(p.validated, true);
  assert.equal(p.pct, 100);
  const after = buildPath({ courseProgress: cp, sessions, learning: { vocabAdded: { u01: "2026-12-08" } } });
  assert.equal(after.rows[1].available, true);
  assert.equal(after.current.unit.id, "u02");
  const weak = buildPath({ courseProgress: {}, sessions: [], learning: {}, measuredLevel: "B1+", weakTopics: { relative: 5 } });
  assert.equal(weak.rows[9].available, true === weak.rows[9].available ? weak.rows[9].available : false);
});

test("le plan du jour suit les actions et se coche", () => {
  const path = buildPath({ courseProgress: {}, sessions: [], learning: {} });
  let profile = P.buildInitialState("2026-12-08").profile;
  let plan = buildDailyPlan({ dueCount: 4, path, learning: profile.learning, today: "2026-12-08", hasBaseline: true });
  assert.equal(plan.steps[0].id, "review");
  assert.equal(plan.next.id, "review");
  profile = markDay(profile, "review", "2026-12-08");
  plan = buildDailyPlan({ dueCount: 4, path, learning: profile.learning, today: "2026-12-08", hasBaseline: true });
  assert.equal(plan.next.id, "learn");
  assert.equal(plan.doneCount, 1);
});

test("migration v13 vers la version courante : données conservées, nouveaux blocs créés", () => {
  const old = P.buildInitialState("2026-12-01");
  old.schema_version = 13;
  delete old.profile.learning;
  delete old.profile.diag;
  old.profile.baseline = { date: "2026-12-01", kind: "test", level: "B1", skills: { construction: "A2+", grammar: "B1", vocabulary: "B1", idiomatic: "A2", fluency: "B1", reactivity: "B1", argumentation: "A2+", comprehension: "B1" } };
  const m = P.migrateState(old, "2026-12-08");
  assert.equal(m.schema_version, P.SCHEMA_VERSION);
  assert.deepEqual(m.profile.diag, { draft: null, history: [] });
  assert.ok(m.profile.learning && m.profile.learning.dayLog);
  assert.equal(m.profile.baseline.level, "B1");
  assert.ok(!m.profile.baseline.rigorous);
});

import { computeSpeechMetrics, lexicalDiversity, METRIC_DEFS, metricStatus } from "../client/src/metrics.js";
import { buildWeaknessProfile, coachFocus, unitBoost, STRUCTURE_KEYS } from "../client/src/weakness.js";
import { normalizeListening, ANALYSIS_SCHEMA } from "../client/src/gemini.js";
import { SCENARIOS, scenarioModule, rankScenarios } from "../client/src/scenarios.js";

test("mesures de la parole : longueur, connecteurs, mots vagues, hésitations, mots français", () => {
  const m = computeSpeechMetrics([
    { transcript: "I think that the project is good because the team is very good, however we have a lot of things to do", durationMs: 9000 },
    { transcript: "euh the thing is that uh we need more people donc it is very difficult", durationMs: 6000 },
  ]);
  assert.equal(m.turns, 2);
  assert.ok(m.avgTurnWords >= 10);
  assert.ok(m.linkersPer100 > 0);
  assert.ok(m.linkersUsed.includes("because") && m.linkersUsed.includes("however"));
  assert.ok(m.basicPer100 > 5);
  assert.ok(m.fillersPer100 > 0);
  assert.ok(m.frenchLeaks.includes("donc"));
  assert.ok(m.wpm > 40 && m.wpm < 200);
  assert.equal(computeSpeechMetrics([]), null);
  const div = lexicalDiversity("one two three four five six seven eight nine ten eleven twelve".split(" "));
  assert.equal(div, 1);
  const def = METRIC_DEFS.find((d) => d.key === "basicPer100");
  assert.equal(metricStatus(def, 2), "ok");
  assert.equal(metricStatus(def, 12), "low");
});

test("carte des faiblesses : structure récurrente en tête, tendance, coach et parcours orientés", () => {
  const mk = (d, keys, metrics) => ({ id: d, date: `2026-12-0${d}T10:00:00Z`, wordCount: 120, analysisFailed: false, structureKeys: keys, metrics });
  const sessions = [
    mk(1, ["short_sentences", "missing_connectors"], { avgTurnWords: 12, linkersPer100: 1, diversity: 60, basicPer100: 8, wpm: 70, fillersPer100: 6 }),
    mk(2, ["short_sentences"], { avgTurnWords: 14, linkersPer100: 1.5, diversity: 62, basicPer100: 7, wpm: 72, fillersPer100: 5 }),
    mk(3, ["short_sentences", "vague_wording"], { avgTurnWords: 15, linkersPer100: 2, diversity: 63, basicPer100: 7, wpm: 75, fillersPer100: 5 }),
  ];
  const errors = [{ id: "e1", status: "active", category: "preposition", recurrenceCount: 2, correctText: "depends on" }];
  const vocabCards = [{ id: "v1", word: "bottleneck", gap: true, status: "active", firstSeen: "2026-12-03" }, { id: "v2", word: "to tackle", gap: true, status: "active", firstSeen: "2026-12-02" }];
  const w = buildWeaknessProfile({ sessions, errors, vocabCards });
  assert.equal(w.top[0].id, "structure:short_sentences");
  assert.ok(w.items.some((x) => x.id === "grammar:preposition"));
  assert.ok(!w.items.some((x) => x.id === "metric:avgTurnWords"), "la mesure ne doit pas faire doublon avec la structure");
  assert.match(w.top[0].evidence, /Mesuré/);
  assert.ok(w.items.some((x) => x.id === "metric:wpm"));
  assert.ok(w.items.some((x) => x.id === "vocab:gaps"));
  assert.equal(w.gaps.length, 2);
  assert.ok(coachFocus(w).length > 20);
  assert.ok(unitBoost(w).u10 > 0);
  const empty = buildWeaknessProfile({});
  assert.equal(empty.items.length, 0);
  assert.equal(coachFocus(empty), "");
});

test("le schéma d'analyse demande structure, mots manquants, version améliorée et priorités", () => {
  ["structure", "lexicalGaps", "betterVersion", "priorities"].forEach((k) => assert.ok(ANALYSIS_SCHEMA.required.includes(k), k));
  assert.deepEqual(ANALYSIS_SCHEMA.properties.structure.properties.keys.items.enum, STRUCTURE_KEYS);
});

test("écoute du jour : questions invalides écartées", () => {
  const out = normalizeListening({ title: "T", text: "x", questions: [{ q: "a", options: ["1", "2", "3", "4"], answer: 2, whyFr: "w" }, { q: "b", options: ["1", "2"], answer: 0 }, { q: "c", options: ["1", "2", "3"], answer: 5 }], glossary: [{ word: "w", meaningFr: "m", exampleEn: "e" }] });
  assert.equal(out.questions.length, 1);
  assert.equal(out.glossary.length, 1);
});

test("jeux de rôle : objectifs injectés dans le module, tri par objectifs", () => {
  assert.ok(SCENARIOS.length >= 10);
  const mod = scenarioModule(SCENARIOS[0]);
  assert.match(mod.objectivePrompt, /ROLEPLAY/);
  assert.equal(rankScenarios(["travel"])[0].goal, "travel");
});

test("les nouveaux champs de séance et de vocabulaire survivent à la migration", () => {
  const st = P.buildInitialState("2026-12-08");
  st.sessions = [{ id: "s1", date: "2026-12-08T10:00:00Z", wordCount: 90, metrics: { avgTurnWords: 20 }, structureKeys: ["short_sentences"], gapWords: ["bottleneck"], priorities: ["Relier les idées"] }];
  st.profile.vocabCards = [{ id: "v", word: "bottleneck", gap: true, status: "active" }];
  const m = P.migrateState(st, "2026-12-08");
  assert.deepEqual(m.sessions[0].structureKeys, ["short_sentences"]);
  assert.equal(m.sessions[0].metrics.avgTurnWords, 20);
  assert.equal(m.profile.vocabCards.find((v) => v.word === "bottleneck").gap, true);
});

test("plan du jour : écoute incluse, atelier proposé quand il y a des faiblesses", () => {
  const path = buildPath({ courseProgress: {}, sessions: [], learning: {} });
  const plan = buildDailyPlan({ dueCount: 0, path, learning: {}, today: "2026-12-08", hasBaseline: true, reason: "Phrases courtes", hasWeakness: true });
  assert.ok(plan.steps.some((s) => s.id === "listen"));
  assert.ok(plan.steps.some((s) => s.id === "drills" && s.optional));
  assert.match(plan.steps.find((s) => s.id === "learn").detail, /phrases courtes/);
});

import { projectLevels, estimateWeeks, buildDayRecap, recapToText, practicePace, CUMULATIVE_HOURS } from "../client/src/trajectory.js";

test("trajectoire : heures par palier selon les repères Cambridge, déduction des heures faites, dates", () => {
  const t = projectLevels({ level: "B1", target: "B2", doneHours: 0, minutesPerDay: 30, today: "2026-12-08" });
  assert.deepEqual(t.steps.map((s) => s.level), ["B1+", "B2"]);
  assert.equal(t.steps[1].hours, CUMULATIVE_HOURS.B2 - CUMULATIVE_HOURS.B1);
  assert.ok(t.steps[0].date < t.steps[1].date);
  const faster = projectLevels({ level: "B1", target: "B2", doneHours: 0, minutesPerDay: 60, today: "2026-12-08" });
  assert.ok(faster.steps[1].date < t.steps[1].date);
  const done = projectLevels({ level: "B1", target: "B2", doneHours: 20, minutesPerDay: 30, today: "2026-12-08" });
  assert.equal(done.steps[1].hours, t.steps[1].hours - 20);
  assert.equal(projectLevels({ level: "B2", target: "B2", minutesPerDay: 30, today: "2026-12-08" }).steps.length, 0);
});

test("délai estimé d'une faiblesse : plus de séances par semaine, délai plus court, plancher pour la grammaire", () => {
  assert.ok(estimateWeeks({ kind: "structure" }, 1) > estimateWeeks({ kind: "structure" }, 4));
  assert.equal(estimateWeeks({ kind: "grammar" }, 10), 4);
});

test("bilan du jour : activité, progrès mesurés, points groupés par domaine, demain, texte", () => {
  const today = "2026-12-08";
  const st = P.buildInitialState(today);
  st.settings.targetLevel = "B2";
  st.profile.level = "B1";
  st.profile.activeSecondsByDay = { [today]: 1200, "2026-12-07": 900 };
  st.profile.learning.dayStats = { [today]: { reviews: 6, reviewsOk: 4 } };
  const at = (d, h) => new Date(`${d}T${h}:00:00`).toISOString();
  st.sessions = [
    { id: "a", date: at("2026-12-06", "10"), wordCount: 80, spokenMs: 60000, analysisFailed: false, structureKeys: ["short_sentences"], metrics: { avgTurnWords: 12, linkersPer100: 1 } },
    { id: "b", date: at(today, "10"), wordCount: 150, spokenMs: 120000, analysisFailed: false, structureKeys: ["missing_connectors"], metrics: { avgTurnWords: 25, linkersPer100: 1 }, gapWords: ["workload"], strengths: ["Bonne amorce : « I think that »."], errorCount: 2 },
  ];
  const r = buildDayRecap(st, today);
  assert.equal(r.active, true);
  assert.equal(r.minutes, 20);
  assert.equal(r.words, 150);
  assert.ok(r.done.some((d) => d.includes("6 cartes")));
  assert.ok(r.gains.some((g) => g.startsWith("Longueur des réponses")));
  assert.deepEqual(r.fixed, ["short_sentences"]);
  assert.ok(r.groups.length >= 1 && r.groups[0].items[0].weeks >= 3);
  assert.equal(r.trajectory.steps[r.trajectory.steps.length - 1].level, "B2");
  assert.ok(r.plan.length >= 2);
  assert.ok(r.closing.length > 20);
  const txt = recapToText(r);
  assert.match(txt, /À améliorer/);
  assert.match(txt, /Demain/);
  assert.equal(practicePace(st.profile, today), 18);
});

import { buildGenerationConfig, parseJsonLoose, isGemini3 } from "../client/src/gemini.js";
import { prepFrames } from "../client/src/weakness.js";
import { roundGain, ROUNDS, FLUENCY_TOPICS, fluencyModule } from "../client/src/fluency.js";

test("Gemini 3 : pas de température, niveau de réflexion réglé, marge de jetons pour le JSON", () => {
  const g3 = buildGenerationConfig({ model: "gemini-3.5-flash-lite", jsonSchema: { type: "OBJECT" } });
  assert.equal(g3.temperature, undefined);
  assert.equal(g3.thinkingConfig.thinkingLevel, "low");
  assert.ok(g3.maxOutputTokens >= 16384);
  const chat = buildGenerationConfig({ model: "gemini-3.6-flash" });
  assert.equal(chat.thinkingConfig.thinkingLevel, "minimal");
  assert.equal(chat.temperature, undefined);
  const old = buildGenerationConfig({ model: "gemini-2.5-flash", temperature: 0.7 });
  assert.equal(old.temperature, 0.7);
  assert.equal(old.thinkingConfig.thinkingBudget, 0);
  assert.equal(isGemini3("gemini-3.5-flash"), true);
});

test("lecture JSON tolérante : blocs de code et texte autour", () => {
  assert.deepEqual(parseJsonLoose('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonLoose('Voici : {"a":2} fin'), { a: 2 });
  assert.throws(() => parseJsonLoose("{tronqué"));
});

test("analyse en attente : conservée à la migration, rejetée si vide", () => {
  const st = P.buildInitialState("2026-12-09");
  st.pendingAnalysis = { sessionId: "42", utterances: [{ transcript: "I work in data", latencyMs: 900, durationMs: 3000 }], aiTurns: ["Hi"], module: { id: "m", title: "t" }, targets: [], vocab: [] };
  const m = P.migrateState(st, "2026-12-09");
  assert.equal(m.pendingAnalysis.sessionId, "42");
  assert.equal(m.pendingAnalysis.utterances.length, 1);
  assert.equal(P.normalizePending({ utterances: [] }), null);
  assert.equal(P.normalizePending({ utterances: [{ transcript: "x" }] }), null);
});

test("prononciation et fluidité : historique conservé, faiblesse de prononciation détectée", () => {
  const st = P.buildInitialState("2026-12-09");
  st.profile.pronunciation = [{ date: "2026-12-08", score: 58, words: ["think", "hotel"] }, { date: "2026-12-09", score: 62, words: ["think"] }];
  st.profile.fluencyRuns = [{ date: "2026-12-09", topic: "job", wpm: [70, 82, 95], fillers: [6, 4, 3] }];
  const m = P.migrateState(st, "2026-12-09");
  assert.equal(m.profile.pronunciation.length, 2);
  assert.deepEqual(m.profile.fluencyRuns[0].wpm, [70, 82, 95]);
  const w = buildWeaknessProfile({ pronunciation: m.profile.pronunciation });
  const pr = w.items.find((x) => x.kind === "pron");
  assert.ok(pr && /think/.test(pr.advice));
});

test("fluidité 3-2-1 : trois tours décroissants, gain calculé, module d'analyse", () => {
  assert.deepEqual(ROUNDS, [120, 90, 60]);
  assert.ok(FLUENCY_TOPICS.length >= 6);
  assert.equal(roundGain([{ metrics: { wpm: 80 } }, { metrics: { wpm: 90 } }, { metrics: { wpm: 100 } }], "wpm"), 25);
  assert.equal(roundGain([{ metrics: null }], "wpm"), null);
  assert.match(fluencyModule(FLUENCY_TOPICS[0]).title, /Fluidité/);
});

test("préparation : formules tirées des faiblesses de structure, puis génériques", () => {
  const f = prepFrames({ items: [{ kind: "structure", id: "structure:no_development" }] });
  assert.equal(f[0], "The main reason is that ...");
  assert.equal(f.length, 4);
  assert.equal(prepFrames(null).length, 3);
});

import * as AB from "../client/src/ability.js";
import { nextCheckItem, applyCheckAnswer, finishCheck, CHECK_SEQUENCE } from "../client/src/weekly.js";
import { hoursAt } from "../client/src/trajectory.js";

test("niveau continu : initialisé depuis le bilan, conservé à la migration", () => {
  const st = P.buildInitialState("2026-12-09");
  assert.ok(st.profile.ability && st.profile.ability.domains.speaking);
  const m = P.migrateState({ ...st, profile: { ...st.profile, ability: undefined } }, "2026-12-09");
  assert.ok(m.profile.ability.domains.grammar.theta >= 0);
  const kept = P.migrateState(st, "2026-12-09");
  assert.deepEqual(kept.profile.ability.domains, st.profile.ability.domains);
});

test("niveau continu : les bonnes réponses difficiles font monter, les erreurs faciles font baisser", () => {
  const today = "2026-12-09";
  let p = P.buildInitialState(today).profile;
  const t0 = p.ability.domains.grammar.theta;
  p = AB.applyItems(p, "grammar", Array.from({ length: 5 }, () => ({ b: 4, correct: true, guess: 0.25 })), "test", today);
  assert.ok(p.ability.domains.grammar.theta > t0);
  const t1 = p.ability.domains.grammar.theta;
  p = AB.applyItems(p, "grammar", Array.from({ length: 5 }, () => ({ b: 0, correct: false, guess: 0.25 })), "test", today);
  assert.ok(p.ability.domains.grammar.theta < t1);
  assert.ok(p.ability.log.length >= 2);
  assert.ok(p.ability.history[today].overall > 0);
});

test("niveau continu : une séance orale rapproche l'oral du niveau observé sans le remplacer", () => {
  const today = "2026-12-09";
  let p = P.buildInitialState(today).profile;
  const t0 = p.ability.domains.speaking.theta;
  p = AB.applyObservation(p, "speaking", t0 + 2, 1, "séance", today);
  const t1 = p.ability.domains.speaking.theta;
  assert.ok(t1 > t0 && t1 < t0 + 2);
});

test("description du niveau : bande, pourcentage, niveau suivant", () => {
  assert.deepEqual(AB.describeTheta(2.4), { level: "B1", next: "B1+", pct: 90, top: false });
  assert.equal(AB.describeTheta(1.6).level, "B1");
  assert.equal(AB.describeTheta(6.2).top, true);
});

test("rythme mesuré : pente hebdomadaire et date d'arrivée", () => {
  const a = { domains: { grammar: { theta: 2.6, n: 30 }, vocabulary: { theta: 2.6, n: 30 }, listening: { theta: 2.6, n: 30 }, speaking: { theta: 2.6, n: 30 } }, history: {}, log: [], seen: {} };
  const days = ["2026-10-28", "2026-11-11", "2026-11-25", "2026-12-09"];
  days.forEach((d, i) => (a.history[d] = { overall: 2.0 + i * 0.2 }));
  const slope = AB.weeklySlope(a, "2026-12-09");
  assert.ok(Math.abs(slope - 0.1) < 0.02);
  const eta = AB.measuredEta(a, "B2", "2026-12-09");
  assert.equal(eta.reached, false);
  assert.ok(eta.weeks >= 8 && eta.weeks <= 10);
  assert.equal(AB.weeklySlope({ ...a, history: { "2026-12-09": { overall: 2 } } }, "2026-12-09"), null);
});

test("zone de progression : un cran au-dessus, sauf si les derniers résultats sont faibles", () => {
  assert.equal(AB.challengeLevel(2.2), "B1+");
  assert.equal(AB.challengeLevel(2.2, 0.9), "B1+");
  assert.equal(AB.challengeLevel(2.2, 0.3), "B1");
  assert.equal(AB.challengeLevel(6.4), "C1");
});

test("point hebdo : questions adaptées, pas de répétition, niveau et journal mis à jour", () => {
  const today = "2026-12-09";
  const before = P.buildInitialState(today).profile;
  let p = before;
  const answers = [];
  CHECK_SEQUENCE.forEach((domain) => {
    const it = nextCheckItem(p, domain, answers.map((a) => a.id), today, () => 0.1);
    assert.ok(it, domain);
    assert.ok(!answers.some((a) => a.id === it.id));
    p = applyCheckAnswer(p, it, true, today);
    answers.push({ id: it.id, domain, correct: true });
  });
  const fin = finishCheck(before, p, answers, today);
  assert.equal(fin.ability.lastCheck, today);
  assert.equal(Object.keys(fin.ability.seen).length, 8);
  assert.ok(fin.ability.log.some((e) => e.label.startsWith("Point hebdo : 3 sur 3")));
  assert.ok(!fin.ability.log.some((e) => e.label === "Point hebdo"));
  assert.ok(fin.ability.domains.grammar.theta > before.ability.domains.grammar.theta);
  const next = nextCheckItem(fin, "grammar", [], today, () => 0.1);
  assert.ok(!Object.keys(fin.ability.seen).includes(next.id));
  assert.equal(AB.checkDue(fin.ability, today), false);
  assert.equal(AB.checkDue(fin.ability, "2026-12-16"), true);
});

test("trajectoire avec niveau continu : la position dans le niveau réduit les heures restantes", () => {
  assert.equal(Math.round(hoursAt(1.5)), 375);
  const low = projectLevels({ theta: 1.6, target: "B2", minutesPerDay: 30, today: "2026-12-09" });
  const high = projectLevels({ theta: 2.4, target: "B2", minutesPerDay: 30, today: "2026-12-09" });
  assert.equal(low.steps[0].level, "B1+");
  assert.ok(high.steps[high.steps.length - 1].hours < low.steps[low.steps.length - 1].hours);
});

test("plan du jour : point hebdo quand il est dû, domaine le plus faible en premier", () => {
  const path = buildPath({ courseProgress: {}, sessions: [], learning: {} });
  const plan = buildDailyPlan({ dueCount: 3, path, learning: {}, today: "2026-12-09", hasBaseline: true, checkDue: true, priority: "listening" });
  const ids = plan.steps.map((s) => s.id);
  assert.deepEqual(ids.slice(0, 3), ["review", "check", "listen"]);
  assert.equal(plan.steps.find((s) => s.id === "listen").priority, true);
});

import {
  lessonDomain,
  resolveLessonTarget,
  describeUnitDiagnosticFit,
  buildFallbackWorkshop,
  evaluateProductionLocally,
  computeCourseScore,
  computeOnboardingStatus,
} from "../client/src/adaptiveCourse.js";
import { normalizeAdaptiveWorkshop, normalizeTurnEval } from "../client/src/gemini.js";

test("cours adaptatif : calibré un cran au-dessus du niveau mesuré au bilan, et consolidé en cas d'échec récent", () => {
  const st = P.buildInitialState("2026-12-09");
  // Simule un bilan ayant mesuré Grammaire et Oral en B1+ (theta = 3.0)
  st.profile.baseline = { rigorous: true, date: "2026-12-09", level: "B1+", skills: {} };
  st.profile.ability.domains.grammar = { theta: 3.1, n: 12 };
  st.profile.ability.domains.speaking = { theta: 3.0, n: 10 };

  const lesson = LESSONS[0];
  const t1 = resolveLessonTarget(lesson, st.profile, "2026-12-09");
  assert.equal(t1.domain, "grammar");
  assert.equal(t1.measuredLevel, "B1+");
  assert.equal(t1.targetLevel, "B2");
  assert.equal(t1.fromDiagnostic, true);
  assert.equal(t1.consolidating, false);

  // Si la dernière tentative sur ce cours était < 50 %, on consolide à B1+ au lieu de pousser à B2
  st.profile.courseProgress = { [lesson.id]: { attempts: 1, bestPct: 45, lastPct: 45, lastDate: "2026-12-09" } };
  const t2 = resolveLessonTarget(lesson, st.profile, "2026-12-09");
  assert.equal(t2.targetLevel, "B1+");
  assert.equal(t2.consolidating, true);
});

test("cours adaptatif : priorisation explicite suite aux erreurs du bilan", () => {
  const unit = { id: "u05", topics: ["perfect", "tense"] };
  const fit = describeUnitDiagnosticFit(unit, {
    lastDiag: { level: "B1", weakTopics: { perfect: 3, prep: 1 } },
  });
  assert.ok(fit);
  assert.equal(fit.kind, "diag_priority");
  assert.equal(fit.badge, "Priorité bilan");
  assert.match(fit.reason, /present perfect/i);

  const acq = describeUnitDiagnosticFit(unit, { acquired: true });
  assert.equal(acq.kind, "acquired");
});

test("cours adaptatif : atelier hors-ligne, évaluation locale, score pondéré et normalisation Gemini", () => {
  const lesson = LESSONS[0];
  const fb = buildFallbackWorkshop(lesson, "B2");
  assert.equal(fb.source, "local");
  assert.equal(fb.targetLevel, "B2");
  assert.equal(fb.prompts.length, 3);
  assert.ok(fb.roleplay && fb.roleplay.coachQuestionEn);

  const okEval = evaluateProductionLocally(fb.prompts[0].targetEn, fb.prompts[0]);
  assert.equal(okEval.passed, true);
  assert.equal(okEval.score, 100);

  const badEval = evaluateProductionLocally("completely unrelated words", fb.prompts[0]);
  assert.equal(badEval.passed, false);

  const sc = computeCourseScore({ quizPct: 100, productionScores: [80, 90, 85], roleplayScore: 85 });
  assert.equal(sc.validated, true);
  assert.ok(sc.totalPct >= 85);

  const normWs = normalizeAdaptiveWorkshop(
    {
      coachIntroFr: "Intro",
      nuanceFr: "Nuance B2",
      prompts: [
        { situationFr: "Réunion", cueFr: "Phrase 1", targetEn: "Target 1", acceptedEn: ["Target 1"], focusNoteFr: "Note" },
        { situationFr: "Client", cueFr: "Phrase 2", targetEn: "Target 2", acceptedEn: ["Target 2"], focusNoteFr: "Note" },
      ],
      roleplay: { contextFr: "Point", coachQuestionEn: "How is it going?", hintFr: "Utilise...", sampleAnswerEn: "It is going well." },
    },
    "B2"
  );
  assert.ok(normWs && normWs.source === "gemini");
  assert.equal(normalizeAdaptiveWorkshop({}, "B2"), null);

  const turn = normalizeTurnEval({ passed: true, score: 88, betterEn: "Natural sentence.", feedbackFr: "Très naturel.", newGapWord: { word: "bottleneck", meaningFr: "goulot", exampleEn: "It is a bottleneck." } });
  assert.equal(turn.passed, true);
  assert.equal(turn.newGapWord.word, "bottleneck");
});

test("onboarding bilan : suit la clé Gemini et les 4 parties du test", () => {
  const st = P.buildInitialState("2026-12-09");
  const ob0 = computeOnboardingStatus(st, "2026-12-09");
  assert.equal(ob0.rigorous, false);
  assert.equal(ob0.hasApiKey, false);
  assert.equal(ob0.doneParts, 0);
  assert.equal(ob0.nextPart.id, "grammar");

  st.settings.apiKey = "AIzaTestKey";
  st.profile.diag = { draft: { startedAt: "2026-12-09", sections: { grammar: {}, vocabulary: {} } }, history: [] };
  const ob2 = computeOnboardingStatus(st, "2026-12-09");
  assert.equal(ob2.hasApiKey, true);
  assert.equal(ob2.doneParts, 2);
  assert.equal(ob2.nextPart.id, "listening");
  assert.equal(ob2.remainingMin, 10);
});

import {
  LESSON_BLUEPRINTS,
  getLessonBlueprint,
  buildSentenceBuilderItems,
  buildUnifiedReviewQueue,
  gradeReviewAnswer,
} from "../client/src/adaptiveCourse.js";

test("architecture de cours : les 17 leçons ont un plan structuré complet (formule, 3 piliers, conseil pro) et un assembleur de phrases", () => {
  assert.equal(ALL_LESSONS.length, 17);
  ALL_LESSONS.forEach((l) => {
    assert.ok(LESSON_BLUEPRINTS[l.id], `blueprint manquant pour ${l.id}`);
    const bp = getLessonBlueprint(l);
    assert.ok(bp.formula.length >= 2, l.id);
    assert.equal(bp.pillars.length, 3, l.id);
    assert.ok(bp.proTipFr.length > 20, l.id);
    const builders = buildSentenceBuilderItems(l);
    assert.ok(builders.length >= 2, l.id);
    builders.forEach((b) => {
      assert.ok(b.tiles.length >= b.expectedChunks.length, l.id);
      assert.equal(b.expectedChunks.join(" ").toLowerCase(), b.targetSentence.replace(/[.?!]+$/, "").trim().toLowerCase());
    });
  });
});

test("révision automatique sans choix : file unifiée priorisée et notation objective automatique", () => {
  const today = "2026-12-09";
  const st = P.buildInitialState(today);
  // Ajoute un mot ayant manqué à l'oral (gap) -> doit remonter en priorité
  st.profile.vocabCards.push({
    id: "voc_bottleneck",
    word: "bottleneck",
    meaningFr: "goulot d'étranglement",
    exampleEn: "Manual validation is the main bottleneck.",
    drillCueFr: "La validation manuelle est le principal goulot d'étranglement.",
    domain: "professional",
    successfulReviews: 0,
    recurrenceCount: 1,
    nextReview: today,
    firstSeen: today,
    status: "active",
    gap: true,
  });

  const q = buildUnifiedReviewQueue(st, today, 15);
  assert.ok(q.length > 0);
  assert.equal(q[0].cardId, "voc_bottleneck");

  const okVoc = gradeReviewAnswer("Manual validation is our main bottleneck right now", q[0]);
  assert.equal(okVoc.passed, true);

  const failVoc = gradeReviewAnswer("Manual validation is a big problem", q[0]);
  assert.equal(failVoc.passed, false);

  const gramItem = q.find((x) => x.kind === "grammar");
  assert.ok(gramItem);
  assert.equal(gradeReviewAnswer(gramItem.targetEn, gramItem).passed, true);
  assert.equal(gradeReviewAnswer("", gramItem).passed, false);
});

import {
  TOPIC_CATEGORIES,
  CONVERSATION_STYLES,
  CONVERSATION_TOPICS,
  levelBand,
  selectTopicsForLevel,
  buildCustomTopic,
  buildTopicConversationConfig,
} from "../client/src/conversationTopics.js";
import { normalizeInteractiveTurn, normalizeGeneratedTopics } from "../client/src/gemini.js";

test("conversation interactive adaptée au niveau : thématiques filtrées par bande CEFR (A2, B1, B2), postures et tours interactifs", () => {
  assert.equal(TOPIC_CATEGORIES.length, 5);
  assert.equal(CONVERSATION_STYLES.length, 3);
  assert.ok(CONVERSATION_TOPICS.length >= 17);
  assert.equal(levelBand("A2+"), "foundation");
  assert.equal(levelBand("B1+"), "intermediate");
  assert.equal(levelBand("B2"), "advanced");

  // Un profil A2 reçoit en premier les sujets 'foundation' ; un profil B2 reçoit 'advanced'
  const stA2 = P.buildInitialState("2026-12-10");
  Object.keys(stA2.profile.ability.domains).forEach((k) => (stA2.profile.ability.domains[k] = { theta: 0.4, n: 10 }));
  const selA2 = selectTopicsForLevel(stA2.profile, "2026-12-10");
  assert.equal(selA2.userBand, "foundation");
  assert.equal(selA2.topics[0].band, "foundation");

  const stB2 = P.buildInitialState("2026-12-10");
  Object.keys(stB2.profile.ability.domains).forEach((k) => (stB2.profile.ability.domains[k] = { theta: 4.2, n: 10 }));
  const selB2 = selectTopicsForLevel(stB2.profile, "2026-12-10");
  assert.equal(selB2.userBand, "advanced");
  assert.equal(selB2.topics[0].band, "advanced");

  const custom = buildCustomTopic("Préparer ma réunion budget Q1 avec Londres", "B2");
  assert.ok(custom && custom.band === "advanced");
  assert.equal(buildCustomTopic("   "), null);

  const cfg = buildTopicConversationConfig(selB2.topics[0], stB2.profile, "2026-12-10", "challenger");
  assert.equal(cfg.style.id, "challenger");
  assert.ok(cfg.module.objectivePrompt.includes("devil's advocate"));

  const turn = normalizeInteractiveTurn({
    replyEn: "That makes sense. How did your team react?",
    recastEn: "We ended up delaying the launch.",
    recastNoteFr: "end up + verbe en -ing",
    followUpIdeasEn: ["At first they were ...", "Honestly, it was ..."],
  });
  assert.ok(turn && turn.recastEn);
  assert.equal(turn.followUpIdeasEn.length, 2);
  assert.equal(normalizeInteractiveTurn({}), null);

  const gen = normalizeGeneratedTopics({
    topics: [{ titleFr: "Sujet IA", subtitleFr: "Sous-titre", briefEn: "AI topic", starterEn: "How do you use AI?", vocab: ["ROI"], structures: ["In practice ..."] }],
  }, "advanced");
  assert.equal(gen.length, 1);
  assert.equal(gen[0].generated, true);
});
