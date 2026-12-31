import test from "node:test";
import assert from "node:assert/strict";
import "../public/eloqa-core.js";

const C = globalThis.EloqaCore;
const now = new Date(2026, 11, 30, 10).getTime(), day = 86400000;
const quiz = ["I live ___ Paris.", "at", "in", "Devant une ville : in.", 2];
const trials = (s) => s.split(" ").reverse().map((x) => ({ level: +x[0], ok: x[1] === "+" }));

test("test adaptatif : 100 % jusqu’à C1 et trois échecs B1 bloquent B2",()=>{
  const perfect=[0,1,2,3,4,5].map(level=>({level,ok:true}));
  assert.equal(C.scoreTrials(perfect),5);
  assert.equal(C.scoreTrials([{level:5,ok:true},...Array(3).fill({level:3,ok:false}),{level:4,ok:true},{level:4,ok:true}])<=2,true);
  assert.equal(C.scoreTrials(perfect.slice(0,3)),null);
  assert.equal(C.scoreTrials([...perfect,{level:5,ok:true,seen:true}]),5);
  assert.equal(C.nextAssessmentItem([{id:"a",level:1},{id:"b",level:4}],[]).id,"a");
});
test("voix et transcription : tolérance sans attribuer l’écrit à l’oral",()=>{
  assert.ok(C.similarity("I live in London!","i live in london")>=.85);
  assert.ok(C.similarity("I live in Londn","I live in London")>=.85);
  const typing=C.oralMetrics([{a:"Although I speak English, I hesitate.",voice:false}]);
  assert.equal(typing.utterances,0);
  const talking=C.oralMetrics([{a:"Although I speak English, I hesitate.",voice:true}]);
  assert.equal(talking.utterances,1);
  assert.deepEqual(talking.connectors,["although"]);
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
  // Four quizzes alone no longer retire a target.
  assert.equal(list.length,1);
  assert.equal(t.stage,3);
  assert.equal(t.state,"drilled");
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

const correction={kind:"error",ruleKey:"responsible-for",said:"I am responsible of a team",
  form:"I am responsible for a team.",why:"Responsible est suivi de for.",skill:1,
  quiz:["Responsible ___ sales","of","for","On dit responsible for.",2]};
const reuse={voice:true,q:"What do you do at work?",a:"Now I’m responsible for training two colleagues."};
test("James → miroir J+3 → Déclic J+7 → réemploi différent et vérifié",()=>{
  const memory=[], log={time:now,turns:[{a:correction.said}]};
  const {ids}=C.integrateReport(memory,log,{targets:[correction]},[],now);
  const t=memory[0];
  assert.equal(t.state,"spotted");
  assert.equal(t.ruleKey,correction.ruleKey);
  assert.ok(!C.mirrorTarget(t,correction.said,now));
  assert.ok(C.mirrorTarget(t,"Um, I'm responsible for a team!",now));
  assert.equal(t.state,"mirrored");
  assert.equal(t.due,C.civilDay(now)+3);
  // Réviser le jour même ne saute pas d'étape : la phrase revient bien à J+3.
  assert.ok(!C.reviewTarget(memory,t,true,now));
  assert.equal(t.state,"mirrored");
  assert.equal(t.due,C.civilDay(now)+3);
  assert.deepEqual(C.memoryPlan(memory,now+2*day),[]);
  assert.equal(C.memoryPlan(memory,now+3*day)[0].id,t.id);
  assert.ok(C.reviewTarget(memory,t,true,now+3*day));
  assert.equal(t.state,"drilled");
  assert.equal(t.due,C.civilDay(now)+10);
  assert.ok(!C.reviewTarget(memory,t,true,now+3*day));
  t.due=C.civilDay(now)+7;
  assert.equal(C.memoryPlan(memory,now+7*day)[0].id,t.id);
  const r={time:now+7*day,turns:[reuse],liveMode:true};
  assert.deepEqual(C.integrateReport(memory,r,{verifiedTargetIds:ids},ids).verified,ids);
  assert.equal(t.state,"autonomous");
  assert.equal(t.proof.quote,reuse.a);
  assert.equal(C.dueTargets(memory,now+60*day).length,0);
  assert.equal(C.cleanTargets(memory)[0].state,"autonomous");
});
test("Une identification seule, un indice ou une fausse citation ne valide rien",()=>{
  const list=[], t=C.addTarget(list,correction,now), ids=[t.id];
  const later=now+7*day;
  for(const turn of [{...reuse,hint:true},{...reuse,demo:true},{...reuse,followedModel:true},
      {...reuse,a:correction.said},{...reuse,a:correction.form},{...reuse,a:"Um, "+correction.form},{...reuse,a:"I'm responsible of a project."},
      {...reuse,q:"Say: I am responsible for sales",a:"I am responsible for sales"}]){
    C.integrateReport(list,{time:later,turns:[turn]},{verifiedTargetIds:ids},ids);
    assert.equal(t.state,"spotted");
  }
  C.integrateReport(list,{time:later,turns:[reuse]},{verifiedTargetIds:["inventé"],targets:[correction]},ids);
  assert.equal(list.length,1);
  assert.equal(t.state,"spotted");
  assert.equal(C.noticeUse(list,reuse,later),1);
  assert.equal(t.proof.by,"local");
});
test("Migration et rechute : la même carte reprend au lendemain",()=>{
  const old={...correction,stage:2,due:C.civilDay(now)};
  const list=C.cleanTargets([old,old]);
  assert.equal(list.length,1);
  assert.equal(list[0].state,"drilled");
  const id=list[0].id;
  C.addTarget(list,correction,now);
  assert.equal(list[0].id,id);
  assert.equal(list[0].due,C.civilDay(now)+1);
  assert.equal(list[0].stage,0);
});
test("Mot demandé à James : en mémoire jusqu’au réemploi personnel",()=>{
  const list=[],said="I need a devis";
  const word={...correction,kind:"word",ruleKey:"quote",form:"quote",said,
    why:"Un devis se dit quote.",quiz:["Can you send a ___?","quote","chair","Demander un devis.",1]};
  const {ids}=C.integrateReport(list,{time:now,turns:[{a:said}]},{targets:[word]},[]);
  assert.equal(ids.length,1);
  assert.equal(C.noticeUse(list,{q:"Can you say quote?",a:"I want a quote"},now+day),0);
  assert.equal(C.noticeUse(list,{a:"Please send me a quote"},now+day),1);
});

test("situations 8 à 23 : les réponses hors sujet, répétées ou en français sont refusées", () => {
  const good=["Could I have some water, please?","It’s nine o’clock.","I go by bus.","I need some bread.","I’d like a table for two.","I work with a small team.","There is a problem with the order.","Could we meet on Tuesday?","I finished a project last week.","I would make our meetings shorter.","Working from home is quieter than the office.","I see your point, but I need more time.","The risk is that we might miss the deadline.","For example, our last project took twice as long.","Although it costs more, I think it will save time.","We could start small while keeping the main plan."];
  const varied=["Can I get a glass of water","It is half past ten","I usually drive to work","We need two tickets","Can we book for four","I manage a digital team","The printer is not working","How about Friday instead","We launched a new website","I'd hire two people","The train is faster than the car","I'm not sure I agree","We could lose a client","When I tried it, sales went up","I think they would like the idea","Let's do both, one after the other"];
  good.forEach((s,i)=>assert.ok(C.onTopic(i+8,s),s));
  varied.forEach((s,i)=>assert.ok(C.onTopic(i+8,s),s));
  for(let k=8;k<24;k++)for(const s of ["bla bla bla","je suis un chat","I risk","","blue green red","but but but but","je pense que but would could"])
    assert.ok(!C.onTopic(k,s),k+" "+s);
  assert.ok(!C.onTopic(24,"I think so because")&&!C.onTopic(3,"I think so because"));
});

test("l'exigence monte avec les étapes", () => {
  assert.ok(C.longEnough(0,"Sam")&&C.longEnough(undefined,"Yes"));
  assert.ok(!C.longEnough(7,"Yes")&&C.longEnough(9,"It’s nine o’clock."));
  assert.ok(!C.longEnough(20,"I agree with you")&&C.longEnough(20,"The risk is that we lose time."));
  assert.equal(new Set([0,6,14].map(C.expectation)).size,3);
});
