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

test("Chrome Android : cumuls, chevauchements et répétitions volontaires",()=>{
  assert.equal(C.mergeSpeech("My name","My name is Sam"),"My name is Sam");
  assert.equal(C.mergeSpeech("I am Sam.","sam"),"I am Sam.");
  assert.equal(C.mergeSpeech("I like green","green tea"),"I like green tea");
  assert.equal(C.mergeSpeech("I","I'm here"),"I I'm here");
  assert.equal(C.mergeSpeech("","very very good"),"very very good");
  assert.equal(C.mergeSpeech("we are","are"),"we are");
  assert.equal(C.mergeSpeech("I go","going home"),"I go going home");
});
test("Silence sans indice, permission refusée, audio et délais",()=>{
  assert.equal(C.resolveVoiceAction("no-speech",false,true),"retry");
  assert.equal(C.resolveVoiceAction(null,false,false),"wait");
  assert.equal(C.resolveVoiceAction("not-allowed",false,true),"error");
  assert.equal(C.resolveVoiceAction(null,true,true),"send");
  assert.equal(C.isIOS("iPhone","",0),true);
  assert.equal(C.isIOS("","MacIntel",5),true);
  assert.equal(C.isIOS("Android","Linux",5),false);
  let s={quiet:0,elapsed:0,heard:0};
  const frame=v=>s=C.detectSilence(new Float32Array(1600).fill(v),16000,s,1000);
  for(let i=0;i<50;i++)frame(0);
  assert.equal(s.finish,false);
  frame(.15);frame(.15);
  for(let i=0;i<9;i++)frame(0);
  assert.equal(s.finish,false);
  assert.equal(frame(0).finish,true);
});
test("WAV PCM mono 16 kHz, conversion 44,1 et 48 kHz",()=>{
  for(const rate of [44100,48000]){
    const bytes=C.toWav16k([new Float32Array(rate/2).fill(-1),new Float32Array(rate/2).fill(1)],rate);
    const v=new DataView(bytes.buffer);
    assert.equal(bytes.length,32044);
    assert.equal(v.getUint32(24,true),16000);
    assert.equal(v.getUint16(22,true),1);
    assert.equal(v.getInt16(44,true),-32768);
    assert.equal(v.getInt16(32042,true),32767);
  }
});
test("Import idempotent : identité, date du bilan, brouillon et sauvegardes anciennes",()=>{
  const a={k:0,time:10,turns:[],report:{time:11,lesson:"first",win:"yes"}};
  const b={...a,report:{time:15,lesson:"last"}};
  const d={study:1,k:0,time:10,done:false,answers:[]};
  const records=C.mergeSessions([a,d],[b,a,{...a,k:1},{...d,time:12}]);
  assert.equal(records.length,3);
  assert.deepEqual(records.find(r=>r.report&&r.k===0).report,{time:15,lesson:"last",win:"yes"});
  assert.equal(records.filter(r=>r.study).length,1);
  assert.deepEqual(C.mergeSessions(records,[a,b]),records);
  assert.equal(C.mergeSessions([],[d,{...d,time:12}])[0].time,12);
});
test("Export client : statistiques, analyse en attente, aucun secret",()=>{
  const sessions=C.clientSessions({schema_version:18,settings:{apiKey:"fake"},sessions:[
    {date:"2026-03-01",id:"a",wordCount:22},{date:"2026-03-02",id:"b",analysisFailed:true}],
    pendingAnalysis:{sessionId:"b",utterances:[{transcript:"My name is Alex"}]}});
  assert.equal(sessions[0].client.words,22);
  assert.equal(sessions[0].turns.length,0);
  assert.equal(sessions[1].turns[0].a,"My name is Alex");
  assert.ok(!JSON.stringify(sessions).includes("fake"));
});

test("Ancien client : les erreurs actives gardent leur échéance, les acquises restent écartées",()=>{
  const e={status:"active",faultyText:"I live at Paris",correctText:"I live in Paris",nextReview:"2026-03-01",successfulReviews:1};
  const cards=C.clientTargets({errors:[e,{...e,status:"extinct",correctText:"other"}]},now);
  assert.equal(cards.length,1);
  assert.equal(cards[0].due,Date.UTC(2026,2,1)/86400000);
  assert.equal(cards[0].quiz[cards[0].quiz[4]],e.correctText);
});
test("Une séance achevée remplace son brouillon même si elle a changé de date",()=>{
  const draft={study:1,k:0,time:10,done:false,answers:[]};
  const done={...draft,startedAt:10,time:22,done:true};
  assert.deepEqual(C.mergeSessions([draft],[done,draft]),[done]);
});
