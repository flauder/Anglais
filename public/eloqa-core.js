// Logique pure d'Eloqa : niveaux, mémoire des erreurs, plan, voix en direct.
// Aucun accès au stockage ni à la page. Testé par tests/eloqa-core.test.js.
(() => {
  const DAY = 86400000;
  const LEVELS = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 5 };
  const NAMES = ["Bases", "A1", "A2", "B1", "B2", "C1"];
  const INTERVALS = [1, 3, 7, 16];

  const levelOf = (band) => LEVELS[String(band || "").slice(0, 2)] || 0;
  function cefr(score) {
    if (score === null || score === undefined) return "à tester";
    const low = Math.floor(score);
    return NAMES[low] + (low > 0 && low < 5 && score - low >= 0.5 ? "+" : "");
  }
  const normalize = (s) => String(s ?? "").toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?…]/g, "").trim().replace(/\s+/g, " ");
  // Jours civils : évite les journées de 23 ou 25 heures aux changements d'heure.
  function civilDay(time) {
    const d = new Date(time);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;
  }

  // 3PL simplifié, réponse au hasard 25 %, avec a priori de débutant.
  function estimateAbility(trials) {
    const valid=trials.filter(t=>Number.isFinite(t.level)&&typeof t.ok==="boolean"&&!t.seen);
    if(!valid.length)return {theta:0,se:Infinity};
    let best=0,likelihood=-Infinity;
    for(let theta=-1;theta<=6;theta+=0.05){
      let value=-((theta-1.5)**2)/8;
      for(const t of valid){
        const probability=.25+.75/(1+Math.exp(-1.3*(theta-t.level)));
        value+=Math.log(t.ok?probability:1-probability);
      }
      if(value>likelihood){likelihood=value;best=theta}
    }
    let information=.25;
    for(const t of valid){
      const p=.25+.75/(1+Math.exp(-1.3*(best-t.level)));
      information+=1.3**2*((1-p)/p)*((p-.25)/.75)**2;
    }
    return {theta:best,se:1/Math.sqrt(information)};
  }
  function scoreTrials(trials) {
    const unique=trials.filter(t=>!t.seen);
    if(unique.length<4)return null;
    const estimate=estimateAbility(unique);
    const failuresB1=unique.filter(t=>!t.ok&&t.level===3).length;
    if(unique.every(t=>t.ok)&&unique.some(t=>t.level>=5))return 5;
    let score=Math.max(0,Math.min(5,Math.round(estimate.theta)));
    if(failuresB1>=3)score=Math.min(score,2);
    if(unique.length<5)score=Math.min(score,3);
    if(!unique.some(t=>t.level>=4&&t.ok))score=Math.min(score,3);
    if(!unique.some(t=>t.level>=5&&t.ok))score=Math.min(score,4);
    return score;
  }
  function nextAssessmentItem(items, trials) {
    const asked=new Set(trials.map(t=>t.id));
    const theta=estimateAbility(trials).theta;
    const pool=items.filter(i=>!asked.has(i.id));
    if(trials.length>=5&&trials.every(t=>t.ok)){const summit=pool.filter(i=>i.level===5);if(summit.length)return summit.sort((a,b)=>a.id.localeCompare(b.id))[0]}
    return pool.sort((a,b)=>Math.abs(a.level-theta)-Math.abs(b.level-theta)||a.id.localeCompare(b.id))[0]||null;
  }
  function similarity(a,b){
    a=normalize(a).replace(/[^\p{L}\p{N} ]/gu,"");b=normalize(b).replace(/[^\p{L}\p{N} ]/gu,"");
    if(!a||!b)return 0;
    let row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;
    }
    return 1-row[b.length]/Math.max(a.length,b.length);
  }
  function oralMetrics(turns){
    const lines=turns.filter(t=>t.voice&&!t.hint&&!t.demo&&t.a?.trim()).map(t=>normalize(t.a));
    const words=lines.flatMap(x=>x.match(/[a-z']+/g)||[]);
    const connectors=words.filter(w=>["because","although","however","therefore","whereas","while","unless"].includes(w));
    return {utterances:lines.length,meanWords:lines.length?Math.round(words.length/lines.length*10)/10:0,
      uniqueWords:new Set(words).size,lexicalVariety:words.length?Math.round(new Set(words).size/words.length*100)/100:0,
      connectors:[...new Set(connectors)]};
  }

  const ORAL = [
    { key: "understanding", name: "Échange", short: "Échange", about: "Comprendre et répondre à Emma" },
    { key: "vocabulary", name: "Mots en conversation", short: "Mots actifs", about: "Vocabulaire employé avec Emma" },
    { key: "grammar", name: "Grammaire en conversation", short: "Gram. active", about: "Phrases construites avec Emma" },
  ];
  // proofs(record, key) rend { band, quote, note } uniquement si la citation est vérifiée.
  function oralRadar(records, proofs, initial = false, pronunciation = null) {
    const axes = ORAL.map(({ key, name, short, about }) => {
      const found = records.map((r) => proofs(r, key)).filter((p) => p && levelOf(p.band));
      const used = initial ? found.slice(-1) : found.slice(0, 3);
      const mean = used.length ? used.reduce((n, p) => n + levelOf(p.band), 0) / used.length : null;
      return { name, short, about, score: mean === null ? null : Math.round(mean * 2) / 2, proofs: used };
    });
    axes.push({ name: "Prononciation", short: "Prononciation", about: pronunciation?.score!=null?"Intelligibilité indicative sur un enregistrement court":"En attente d’un enregistrement", score: null, proofs: pronunciation?.score!=null?[{band:pronunciation.score+"/100",quote:pronunciation.transcript||"",note:pronunciation.verdictFr||""}]:[], never:pronunciation?.score==null });
    return axes;
  }

  // Mémoire des erreurs de conversation et des mots demandés.
  const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const validQuiz = (q) => Array.isArray(q) && q.length === 5 && q.slice(0, 4).every((x) => typeof x === "string" && x.trim()) && [1, 2].includes(q[4]);
  // Calendar days, not elapsed 24-hour periods. A quiz can never establish autonomy.
  const STATES = ["spotted","mirrored","drilled","autonomous"];
  const keyOf = s => normalize(s).replace(/[^a-z0-9éàèùç]+/g,"-").slice(0,100);
  const targetId = (kind,form) => kind + ":" + encodeURIComponent(normalize(form).replace(/[\ud800-\udfff]/g,""));
  function cleanTargets(list) {
    if (!Array.isArray(list)) return [];
    const result=[];
    for (const t of list) {
      if (!t || !text(t.form,300) || !["error","word"].includes(t.kind) || !validQuiz(t.quiz) ||
          !Number.isFinite(t.due) || !Number.isInteger(t.stage) || t.stage<0 || t.stage>=INTERVALS.length) continue;
      const item={...t,id:text(t.id,1500)||targetId(t.kind,t.form),
        ruleKey:text(t.ruleKey,100)||keyOf(t.form),
        state:STATES.includes(t.state)?t.state:t.stage?"drilled":"spotted"};
      const i=result.findIndex(x=>x.id===item.id||(x.kind===item.kind&&normalize(x.form)===normalize(item.form)));
      if(i<0)result.push(item);
      else if((item.changed||0)>(result[i].changed||0))result[i]=item;
    }
    return result;
  }

  function addTarget(targets, {kind,ruleKey,form,said,why,quiz,skill}, now=Date.now()) {
    form=text(form,300);
    if (!form || !["word","error"].includes(kind) || !validQuiz(quiz))return null;
    const key=text(ruleKey,100);
    const old=targets.find(t=>t.kind===kind&&(normalize(t.form)===normalize(form)||
      (kind==="error"&&key&&key===t.ruleKey&&normalize(t.said)===normalize(said))));
    const next={id:old?.id||targetId(kind,form),kind,ruleKey:key||old?.ruleKey||keyOf(form),
      form,said:text(said,300),why:text(why,500),quiz,skill:Number.isInteger(skill)&&skill>=0&&skill<24?skill:null,
      stage:0,due:civilDay(now)+1,state:"spotted",changed:now,spotted:civilDay(now)};
    if(old){
      if(old.changed>now)return old;
      delete old.proof;delete old.lastDrill;
      return Object.assign(old,next);
    }
    targets.unshift(next);
    return next;
  }
  const dueTargets=(targets,now=Date.now())=>targets.filter(t=>t.state!=="autonomous"&&t.due<=civilDay(now))
    .sort((a,b)=>a.due-b.due);

  function nextReviewTime(t){
    const d=new Date(t.due*DAY);
    return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()).getTime();
  }
  function reviewTarget(targets,t,ok,now=Date.now()){
    if(!targets.includes(t)||t.state==="autonomous")return false;
    const today=civilDay(now);
    // Réviser en avance ne fait pas avancer le calendrier.
    if(ok&&(t.lastDrill===today||t.due>today))return false;
    t.stage=ok?Math.min(t.stage+1,INTERVALS.length-1):0;
    t.state=ok?"drilled":"spotted";
    t.lastDrill=today;t.due=today+INTERVALS[t.stage];t.changed=now;
    return true;
  }

  const wordsOf=s=>normalize(s).replace(/\bi'm\b/g,"i am").replace(/\bit's\b/g,"it is")
    .replace(/\bcan't\b/g,"cannot").replace(/\bi'll\b/g,"i will")
    .replace(/\bi've\b/g,"i have").replace(/\b(don|doesn|didn)'t\b/g,(_,v)=>v.slice(0,-1)+" not")
    .match(/[\p{L}\p{N}']+/gu)||[];
  const lineOf=s=>wordsOf(s).join(" ");
  const contains=(s,phrase)=>!!phrase&&(" "+s+" ").includes(" "+phrase+" ");
  function mirrorMatch(form,answer){
    const a=wordsOf(form),b=wordsOf(answer);
    if(!a.length||!b.length)return false;
    if(a.join(" ")===b.join(" "))return true;
    // Allow hesitation and an immediate restart, never drop the corrected preposition.
    const simple=b.filter((w,i)=>!["um","uh","erm"].includes(w)&&(!i||w!==b[i-1]));
    return simple.join(" ")===a.join(" ");
  }
  function mirrorTarget(t,answer,now=Date.now()){
    if(!t||t.state!=="spotted"||!mirrorMatch(t.form,answer))return false;
    t.state="mirrored";t.stage=1;t.due=civilDay(now)+3;t.changed=now;
    return true;
  }

  function matchesUse(t,turn){
    if(!turn||turn.demo||turn.hint||turn.followedModel||turn.assisted||
       ["aidé","à revoir","avec indice","exemple"].includes(turn.result))return false;
    const utterance=lineOf(turn.a), form=lineOf(t.form), wrong=lineOf(t.said);
    if(!form||!utterance||mirrorMatch(t.form,turn.a)||contains(utterance,wrong)||contains(lineOf(turn.q),utterance))return false;
    if(utterance.split(" ").length<3)return false;
    if(t.kind==="word")return contains(utterance,form)&&!contains(lineOf(turn.q),form);
    const before=wordsOf(t.said), after=wordsOf(t.form);
    let start=0,end=after.length,oldEnd=before.length;
    while(start<Math.min(end,oldEnd)&&after[start]===before[start])start++;
    while(end>start&&oldEnd>start&&after[end-1]===before[oldEnd-1]){end--;oldEnd--}
    // Anchor a changed word to the verb before it, or to the following word.
    const left=start>0&&after[start-1];
    const anchor=left&& !["i","we","he","she","you","they","it"].includes(left);
    const from=anchor?start-1:start;
    const to=Math.min(after.length,Math.max(end,from+2));
    const phrase=after.slice(from,to).join(" ");
    if(!phrase||contains(lineOf(turn.q),phrase))return false;
    if(contains(utterance,form))return true;
    if(end===start)return contains(utterance,phrase)&&to-from>=2;
    if(contains(utterance,phrase)&&to-from>=2)return true;
    const replacement=after.slice(start,end).join(" ");
    const rejected=before.slice(start,oldEnd).join(" ");
    return !!left&&!anchor&&!!rejected&&end-start===1&&replacement.length>=4&&
      !contains(utterance,rejected)&&contains(utterance,left+" "+replacement);
  }

  function noticeUse(targets,turn,now=Date.now(),verifiedIds=null){
    if(typeof turn==="string")turn={a:turn};
    let count=0;
    for(const t of dueTargets(targets,now)){
      if(verifiedIds!==null&&!verifiedIds.includes(t.id))continue;
      if(!matchesUse(t,turn))continue;
      t.state="autonomous";t.stage=Math.min(3,t.stage+1);t.changed=now;
      t.proof={quote:text(turn.a,1500),time:now,voice:!!turn.voice,by:verifiedIds===null?"local":"James"};
      count++;
    }
    return count;
  }

  function integrateReport(targets,record,result,offered,now=Date.now()){
    const ids=[], verified=[];
    const mine=record.turns.filter(t=>!t.demo&&t.a?.trim());
    const approved=Array.isArray(result.verifiedTargetIds)?result.verifiedTargetIds:[];
    for(const id of offered){
      const target=targets.find(t=>t.id===id);
      if(!approved.includes(id)||!target||target.changed>record.time)continue;
      if(mine.some(turn=>noticeUse(targets,turn,record.time,[id])))verified.push(id);
    }
    const items=Array.isArray(result.targets)?result.targets.slice(0,3):[];
    for(const item of items){
      if(!item||!text(item.ruleKey,100)||!text(item.why,500)||!text(item.said,300)||
         !mine.some(t=>lineOf(t.a)===lineOf(item.said))||lineOf(item.form)===lineOf(item.said))continue;
      const q=item.quiz, quiz=Array.isArray(q)?q:[q?.question,q?.a,q?.b,q?.reason,q?.correct];
      const target=addTarget(targets,{...item,quiz},record.time||now);
      if(target&&!ids.includes(target.id))ids.push(target.id);
    }
    return {ids,verified};
  }

  function memoryPlan(targets,time){
    return dueTargets(targets,time).slice(0,3).map(t=>({id:t.id,form:t.form,ruleKey:t.ruleKey,skill:t.skill}));
  }

  function plan(minutes, tired) {
    const total = tired ? Math.min(5, minutes) : minutes;
    const drills = Math.max(1, Math.min(5, Math.round(total * 0.4)));
    return { minutes: total, phases: [["Méthode", 1], ["4 exercices ciblés", drills], ["Conversation avec Emma", Math.max(1, total - 1 - drills)]] };
  }

  function opener(name, count, hour, question) {
    const who = name ? ", " + name : "";
    const hello = hour < 12 ? ["Good morning", "Bonjour"] : hour < 18 ? ["Good afternoon", "Bonjour"] : ["Good evening", "Bonsoir"];
    const lines = [
      [hello[0] + who + "! I just made some tea.", hello[1] + who + " ! Je viens de me faire un thé."],
      ["Hi" + who + "! I was hoping you'd call.", "Salut" + who + " ! J’espérais ton appel."],
      ["Good to hear you" + who + ". I went for a walk earlier.", "Contente de t’entendre" + who + ". Je suis allée marcher tout à l’heure."],
      ["There you are" + who + "! Tell me something.", "Te voilà" + who + " ! Raconte-moi."],
    ];
    const [line, fr] = lines[count % lines.length];
    return { line: line + " " + question[0], fr: fr + " " + question[1] };
  }

  function liveSetup(opt, instruction, handle) {
    return {
      setup: {
        model: "models/" + opt.liveModel,
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { languageCode: opt.accent, voiceConfig: { prebuiltVoiceConfig: { voiceName: opt.liveVoice } } },
        },
        systemInstruction: { parts: [{ text: instruction }] },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        realtimeInputConfig: { automaticActivityDetection: { silenceDurationMs: opt.silence, startOfSpeechSensitivity: opt.sensitivity } },
        contextWindowCompression: { slidingWindow: {} },
        sessionResumption: handle ? { handle } : {},
      },
    };
  }

  // Only fold overlapping recognition fragments, never repeated words inside a phrase.
  function mergeSpeech(base, incoming) {
    const a = String(base || "").trim(), b = String(incoming || "").trim();
    if (!a || !b) return a || b;
    const left = normalize(a).split(" "), right = normalize(b).split(" ");
    for (let n = Math.min(left.length, right.length); n > 0; n--) {
      if (left.slice(-n).join(" ") !== right.slice(0, n).join(" ")) continue;
      if (n === left.length && n < right.length) return b;
      return [a, ...b.split(/\s+/).slice(n)].join(" ");
    }
    return a + " " + b;
  }

  function isIOS(ua, platform, touches) {
    return /iPad|iPhone|iPod/.test(ua) || (platform === "MacIntel" && touches > 1);
  }

  function detectSilence(frame, rate, state, delay) {
    const ms = frame.length * 1000 / rate;
    const rms = Math.sqrt(frame.reduce((n,x) => n+x*x, 0) / frame.length);
    const voiced = rms >= 0.012;
    const quiet = voiced ? 0 : state.quiet + ms;
    const heard = state.heard + (voiced ? ms : 0);
    const elapsed = state.elapsed + ms;
    return { quiet, heard, elapsed, finish: elapsed >= 30000 || (heard >= 120 && quiet >= delay) };
  }

  function resolveVoiceAction(error, hasText, auto) {
    if (error && error !== "no-speech") return "error";
    if (hasText) return "send";
    return auto ? "retry" : "wait";
  }

  function toWav16k(chunks, inRate) {
    let total = 0;
    for (const c of chunks) total += c.length;
    const merged = new Float32Array(total);
    let o = 0;
    for (const c of chunks) {
      merged.set(c, o);
      o += c.length;
    }
    const outRate = 16000;
    const ratio = inRate / outRate;
    const outLen = Math.floor(merged.length / ratio);
    const pcm = new Int16Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      for (let j = start; j < end; j++) sum += merged[j];
      const v = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
      pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    const buffer = new ArrayBuffer(44 + pcm.length * 2);
    const view = new DataView(buffer);
    const w = (off, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    w(0, "RIFF");
    view.setUint32(4, 36 + pcm.length * 2, true);
    w(8, "WAVE");
    w(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, outRate, true);
    view.setUint32(28, outRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    w(36, "data");
    view.setUint32(40, pcm.length * 2, true);
    new Int16Array(buffer, 44).set(pcm);
    return new Uint8Array(buffer);
  }

  const validStudy=(r,byId,schedule)=>r?.study===1 && ["entry","daily"].includes(r.mode) &&
      Number.isFinite(r.time) && typeof r.done==="boolean" && Array.isArray(r.answers) &&
      r.answers.length<=30 && r.answers.every(a=>a&&byId.has(a.id)&&typeof a.text==="string"&&a.text.length<=300&&
        (a.skip===true||a.text===""||byId.get(a.id).axis===4||[byId.get(a.id).answer,...byId.get(a.id).other].includes(a.text))) &&
      Array.isArray(r.queue)&&r.queue.length<=30&&r.queue.every(id=>byId.has(id)) &&
      Number.isInteger(r.target)&&r.target>=0&&r.target<24 &&
      r.answers.every((a,k)=>a.id===r.queue[k]&&(!a.skip||byId.get(a.id).axis===2)) &&
      (r.mode==="entry"?r.answers.every((a,k)=>byId.get(a.id).axis===schedule[k%5])&&
        (r.done?[20,30].includes(r.answers.length)&&r.queue.length===r.answers.length:r.answers.length<30&&r.queue.length===r.answers.length+1)
        :r.queue.length===4&&r.answers.length<=4&&(!r.done||r.answers.length===4));
    function readableLog(r){
      return r!=null&&r.study!==1&&[0,1,2].includes(r.k)&&typeof r.date==="string"&&
        Array.isArray(r.turns)&&r.turns.every(t=>typeof t?.q==="string"&&typeof t.a==="string")&&
        (!r.report||(Array.isArray(r.report.quiz)&&r.report.quiz.every(q=>Array.isArray(q)&&
          q.slice(0,4).every(x=>typeof x==="string"&&x.trim())&&[1,2].includes(q[4]))));
    }
  function microphoneEvidence(logs){
      const samples=[];
      for(const r of logs){
        if(!r.ai||r.demo)continue;
        for(const t of [...r.turns].reverse()){
          if(t.voice!==true||t.demo||!t.a.trim()||!["autonome","aidé","à revoir"].includes(t.result))continue;
          samples.push(t);
          if(samples.length===12)break;
        }
        if(samples.length===12)break;
      }
      const alone=t=>t.result==="autonome"&&!t.hint&&!t.followedModel;
      const total=samples.length;
      return {total,samples,alone};
  }

  function clientTargets(data, now) {
    const targets=[];
    for (const e of Array.isArray(data.errors)?data.errors:[]) {
      if (!["active","to_verify_live"].includes(e?.status)) continue;
      const form=text(e.correctText,300), said=text(e.faultyText,300);
      if (!form || !said || normalize(form)===normalize(said)) continue;
      const why=text(e.note,500)||"Formulation à retenir · "+form;
      const correct=targets.length%2+1;
      const choices=correct===1?[form,said]:[said,form];
      const target=addTarget(targets,{kind:"error",form,said,why,
        quiz:["Quelle formulation utiliser ?",...choices,why,correct]},now);
      if (!target) continue;
      const day=Date.parse(e.nextReview+"T00:00:00Z");
      if (Number.isFinite(day))target.due=Math.floor(day/DAY);
      if(Number.isInteger(e.successfulReviews))target.stage=Math.max(0,Math.min(INTERVALS.length-1,e.successfulReviews));
    }
    return targets;
  }

  function clientSessions(data) {
    if (!data?.schema_version || !Array.isArray(data.sessions)) throw Error("Format inconnu");
    const pending = data.pendingAnalysis;
    return data.sessions.flatMap(s => {
      if (!s || typeof s.date !== "string") return [];
      const time = /^\d{13}$/.test(String(s.id)) ? Number(s.id) : Date.parse(s.date);
      if (!Number.isFinite(time)) return [];
      const turns = [];
      if (pending && s.id != null && pending.sessionId === s.id && Array.isArray(pending.utterances)) {
        pending.utterances.forEach((u,i) => {
          if (typeof u?.transcript === "string" && u.transcript.trim())
            turns.push({q:text(pending.aiTurns?.[i],2000), a:u.transcript.slice(0,4000)});
        });
      }
      const strings = xs => Array.isArray(xs) ? xs.filter(x=>typeof x==="string").slice(0,12) : [];
      const count = n => Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
      return [{time, k:0, date:s.date, turns, ai:false, path:false, client:{
        mode:text(s.mode,100), words:count(s.wordCount), ms:count(s.spokenMs),
        errors:count(s.errorCount), pending:!!s.analysisFailed,
        strengths:strings(s.strengths), priorities:strings(s.priorities)
      }}];
    });
  }

  function mergeSessions(existing, incoming) {
    const records = new Map();
    const id = r => (r.study===1 ? "study:" : "talk:") +
      (r.study===1 && Number.isFinite(r.startedAt) ? r.startedAt :
      (Number.isFinite(r.time) ? r.time : JSON.stringify([r.date,r.turns]))) + ":" + r.k;
    const stamp = r => Math.max(...[r.updatedAt,r.report?.updatedAt,r.report?.time,r.reportTime]
      .map(x=>Number.isFinite(x)?x:Date.parse(x)||0));
    for (const r of [...existing,...incoming]) {
      const key=id(r), old=records.get(key);
      if (!old) { records.set(key,r); continue; }
      if (r.study===1) {
        if ((!old.done && r.done) || (old.done===r.done && r.answers.length>old.answers.length))
          records.set(key,r);
        continue;
      }
      // When old exports have no update timestamp, keep the local report on ties.
      const newer=stamp(r)>stamp(old);
      const best = newer || (!old.report && r.report) || (old.client?.pending && r.client && !r.client.pending);
      const merged=best?{...old,...r}:{...r,...old};
      if (old.report && r.report) merged.report=newer?{...old.report,...r.report}:{...r.report,...old.report};
      if (!merged.turns.length) merged.turns=old.turns.length?old.turns:r.turns;
      records.set(key,merged);
    }
    const sorted=[...records.values()].sort((a,b)=>(b.time||0)-(a.time||0));
    const draft=r=>r.study===1&&!r.done;
    const keep=existing.map(r=>records.get(id(r))).find(draft)||sorted.find(draft);
    return sorted.filter(r=>!draft(r)||r===keep);
  }

  // Situations 8 à 23, hors connexion : mots attendus et phrase anglaise plausible.
  const TOPICS = [
    /^(?=.*\b(?:could|can|may|i'd like|i would like)\b)(?=.*\b(?:water|drink|please|glass|bottle|tea|coffee|juice)\b)/,
    /\b(?:it's|it is)\b|\bo'clock\b|\bhalf past\b|\bquarter (?:to|past)\b|\b(?:am|pm)$/,
    /\bby (?:bus|car|train|bike|metro|tube|tram|motorbike|scooter|subway|underground|taxi|boat)\b|\bon foot\b|\b(?:i|we) (?:usually |often |always |sometimes )?(?:drive|walk|cycle|take|ride|catch|work from home)\b/,
    /\b(?:i|we)(?:'d| would)? (?:also |just |really )?(?:need|want|like|have to buy|am looking for)\b|\bi'm looking for\b|\b(?:could|can) i (?:have|get)\b/,
    /\b(?:table|reservation|reserve|book)\b/,
    /\b(?:i|we)(?:'m| am|'re| are)? (?:\w+ly |also |often |always )?(?:work|manage|lead|help|sell|make|build|run|teach|analy[sz]e|write|design|organi[sz]e|answer|drive|cook|create|develop|support|train|plan|prepare|check|repair|a|an|the|in|responsible|working|managing|leading)\b/,
    /\b(?:there is|there's|there are|there was)\b|\b(?:problem|issue|broken|missing|wrong|error|mistake|late|delayed)\b|\b(?:doesn't|isn't|can't|not) work/,
    /\b(?:could|can|shall|would|may) (?:we|you|i|it)\b|\b(?:how|what) about\b|\binstead\b|\blet's\b/,
    /\b(?:i|we) (?:\w+ly |just |also )?(?:\w{2,}ed|built|made|wrote|led|ran|did|was|were|had|got|won|sent|began|set|sold|taught|found)\b/,
    /\b(?:i|we)(?:'d| would| could| should)\b/,
    /\bthan\b|\bwhereas\b|\bas \w+ as\b|\b(?:more|less|better|worse)\b|\b(?:but|while)\b/,
    /\b(?:but|however|although|disagree|not sure|not convinced|don't (?:think|agree))\b/,
    /\b(?:risk|might|could|may|danger|delay|lose|miss|fail)\b/,
    /\bfor (?:example|instance)\b|\bsuch as\b|\b(?:last|when|once)\b/,
    /\b(?:although|though|because|think|believe|would|could|should|if)\b/,
    /\b(?:could|might|would|if|suggest|compromise|both|instead)\b|\blet's\b/,
  ];
  const FRENCH = new Set("je tu il elle nous vous ils elles suis es est sommes êtes sont un une des les le la du et avec pour dans que qui pas mon ma mes ton ta c'est j'ai mais ou sur au aux".split(" "));
  function onTopic(k, answer) {
    const s = normalize(answer), words = s.split(" ").filter(Boolean), different = new Set(words);
    if (!TOPICS[k - 8] || different.size < (k === 9 ? 2 : 3) || different.size * 2 < words.length) return false;
    if (words.filter((w) => FRENCH.has(w)).length >= 2 || /[éèêàùçœ]/.test(s) && words.some((w) => FRENCH.has(w))) return false;
    return TOPICS[k - 8].test(s);
  }

  // Ce qu'Emma attend d'une réponse selon l'étape, de A1 vers B2.
  const expectation = (k) => k < 6 ? "Un mot peut suffire." :
    k < 14 ? "Attends une phrase complète, même simple. Un mot seul ne suffit plus." :
    "Attends une idée développée : une raison, un exemple ou une nuance, avec un mot de liaison (because, although, however, so, while). Une réponse d’un mot ou sans justification ne suffit pas. À ce niveau, tes répliques peuvent compter trois phrases, avec un vocabulaire B1 à B2, un avis ou une objection courtoise.";
  // Garde-fou si le modèle valide trop vite.
  const longEnough = (k, answer) => {
    const n = normalize(answer).split(" ").filter(Boolean).length;
    return n >= (!Number.isInteger(k) || k < 6 ? 1 : k < 14 ? 3 : 6);
  };

  globalThis.EloqaCore = {
    expectation, longEnough,
    onTopic,
    validStudy, readableLog, microphoneEvidence, clientTargets,
    mergeSpeech, isIOS, detectSilence, resolveVoiceAction, toWav16k, clientSessions, mergeSessions,
    levelOf, cefr, normalize, civilDay, scoreTrials, estimateAbility, nextAssessmentItem, similarity, oralMetrics, oralRadar, cleanTargets, addTarget,
    nextReviewTime, integrateReport, mirrorMatch, mirrorTarget, matchesUse, memoryPlan,
    dueTargets, reviewTarget, noticeUse, plan, opener, liveSetup,
  };
})();
