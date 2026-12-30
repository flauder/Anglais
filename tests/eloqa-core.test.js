import test from "node:test";
import assert from "node:assert/strict";
import "../public/eloqa-core.js";

const C = globalThis.EloqaCore;
const now = new Date(2026, 11, 30, 10).getTime(), day = 86400000;
const quiz = ["I live ___ Paris.", "at", "in", "Devant une ville : in.", 2];
const trials = (s) => s.split(" ").reverse().map((x) => ({ level: +x[0], ok: x[1] === "+" }));

test("le niveau suit les réponses en partant de A2", () => {
  assert.equal(C.scoreTrials(trials("2+ 3+")), null);
  assert.equal(C.scoreTrials(trials("2- 1- 1- 1-")), 0);
  assert.equal(C.scoreTrials(trials("2- 1+ 2- 1+")), 1);
  assert.equal(C.scoreTrials(trials("2+ 3- 2+ 3-")), 2);
  assert.equal(C.scoreTrials(trials("2+ 3+ 4- 3+")), 3);
  assert.equal(C.scoreTrials(trials("2+ 3+ 4+ 5+")), 4);
  assert.equal(C.scoreTrials(trials("4+ 5+ 5+ 5+")), 5);
  assert.deepEqual([null, 0, 1, 2.5, 4, 5].map(C.cefr), ["à tester", "Bases", "A1", "A2+", "B1", "C1"].map((x, i) => i === 4 ? "B2" : x));
});
test("une erreur revient à 1, 3, 7 puis 16 jours, et repart au lendemain après un échec", () => {
  const list = [], t = C.addTarget(list, { kind: "error", form: "I live in Paris.", said: "I live at Paris", why: "x", quiz }, now);
  assert.equal(C.dueTargets(list, now).length, 0);
  assert.equal(C.dueTargets(list, now + day).length, 1);
  C.reviewTarget(list, t, true, now + day);
  assert.equal(t.due, C.civilDay(now) + 4);
  C.reviewTarget(list, t, false, now + 4 * day);
  assert.equal(t.due, C.civilDay(now) + 5);
  for (let i = 0; i < 4; i++) C.reviewTarget(list, t, true, t.due * day);
  assert.equal(list.length, 0);
});
test("pas de doublon, et une phrase réutilisée vaut un rappel", () => {
  const list = [];
  C.addTarget(list, { kind: "word", form: "swim", quiz }, now);
  C.addTarget(list, { kind: "word", form: "Swim.", quiz }, now);
  assert.equal(list.length, 1);
  assert.equal(C.noticeUse(list, "I love swimming", now + day), 0);
  assert.equal(C.noticeUse(list, "I swim every day!", now + day), 1);
  assert.equal(list[0].stage, 1);
});
test("les données abîmées sont écartées", () => {
  const ok = C.addTarget([], { kind: "error", form: "Fine", quiz }, now);
  assert.deepEqual(C.cleanTargets([null, {}, { ...ok, quiz: ["a"] }, { ...ok, stage: 9 }, ok, ok]), [ok]);
  assert.deepEqual(C.cleanTargets("x"), []);
  assert.equal(C.addTarget([], { kind: "error", form: "", quiz }), null);
});
test("la prononciation n'est jamais notée, les axes oraux exigent une preuve", () => {
  const proof = (r, k) => r[k] ? { band: r[k], quote: "q", note: "n" } : null;
  const axes = C.oralRadar([{ grammar: "B2" }, { grammar: "B1" }, {}], proof);
  assert.equal(axes[2].score, 3.5);
  assert.equal(axes[0].score, null);
  assert.equal(axes[3].score, null);
  assert.equal(C.oralRadar([{ grammar: "B2" }, { grammar: "B1" }], proof, true)[2].score, 3);
});
test("la durée du plan est respectée", () => {
  for (const m of [3, 5, 10, 15, 30]) assert.equal(C.plan(m).phases.reduce((n, p) => n + p[1], 0), m);
  assert.equal(C.plan(30, true).minutes, 5);
});
test("l'ouverture change d'une séance à l'autre et garde la question", () => {
  const lines = [0, 1, 2, 3].map((n) => C.opener("Xavier", n, 9, ["Where do you live?", "Où habites-tu ?"]).line);
  assert.equal(new Set(lines).size, 4);
  assert.ok(lines.every((l) => l.endsWith("Where do you live?")));
});
test("la reprise Live transmet le jeton reçu", () => {
  assert.deepEqual(C.liveSetup({}, "x").setup.sessionResumption, {});
  assert.equal(C.liveSetup({}, "x", "abc").setup.sessionResumption.handle, "abc");
});
