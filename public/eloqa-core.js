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

  // trials : du plus récent au plus ancien, { level, ok }.
  // Une réussite compte pour son palier et ceux du dessous, un échec pour son palier et ceux du dessus.
  function scoreTrials(trials) {
    if (trials.length < 3) return null;
    let score = 0;
    for (let n = 1; n <= 5; n++) {
      const recent = trials.filter((t) => (t.ok ? t.level >= n : t.level <= n)).slice(0, 3);
      if (recent.filter((t) => t.ok).length >= 2) score = n;
    }
    return score;
  }

  const ORAL = [
    { key: "understanding", name: "Échange", short: "Échange", about: "Comprendre et répondre à Emma" },
    { key: "vocabulary", name: "Mots en conversation", short: "Mots actifs", about: "Vocabulaire employé avec Emma" },
    { key: "grammar", name: "Grammaire en conversation", short: "Gram. active", about: "Phrases construites avec Emma" },
  ];
  // proofs(record, key) rend { band, quote, note } uniquement si la citation est vérifiée.
  function oralRadar(records, proofs, initial = false) {
    const axes = ORAL.map(({ key, name, short, about }) => {
      const found = records.map((r) => proofs(r, key)).filter((p) => p && levelOf(p.band));
      const used = initial ? found.slice(-1) : found.slice(0, 3);
      const mean = used.length ? used.reduce((n, p) => n + levelOf(p.band), 0) / used.length : null;
      return { name, short, about, score: mean === null ? null : Math.round(mean * 2) / 2, proofs: used };
    });
    axes.push({ name: "Prononciation", short: "Prononciation", about: "Non évaluée : l’application n’analyse pas ta voix", score: null, proofs: [], never: true });
    return axes;
  }

  // Mémoire des erreurs de conversation et des mots demandés.
  const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const validQuiz = (q) => Array.isArray(q) && q.length === 5 && q.slice(0, 4).every((x) => typeof x === "string" && x.trim()) && [1, 2].includes(q[4]);
  function cleanTargets(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list.filter((t) => {
      const ok = t && text(t.form, 300) && ["error", "word"].includes(t.kind) && Number.isFinite(t.due) &&
        Number.isInteger(t.stage) && t.stage >= 0 && t.stage < INTERVALS.length && validQuiz(t.quiz);
      const id = ok && t.kind + ":" + normalize(t.form);
      if (!ok || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }
  function addTarget(targets, { kind, form, said, why, quiz, skill }, now = Date.now()) {
    form = text(form, 300);
    if (!form || !validQuiz(quiz)) return null;
    const old = targets.find((t) => t.kind === kind && normalize(t.form) === normalize(form));
    const next = { kind, form, said: text(said, 300), why: text(why, 500), quiz, skill: Number.isInteger(skill) ? skill : null, stage: 0, due: civilDay(now) + 1 };
    if (old) return Object.assign(old, next);
    targets.unshift(next);
    return next;
  }
  const dueTargets = (targets, now = Date.now()) => targets.filter((t) => t.due <= civilDay(now)).sort((a, b) => a.due - b.due);
  // Réussite : rappel plus lointain, puis acquis. Échec : retour au lendemain.
  function reviewTarget(targets, target, ok, now = Date.now()) {
    const at = targets.indexOf(target);
    if (at < 0) return;
    if (!ok) target.stage = 0;
    else if (++target.stage >= INTERVALS.length) { targets.splice(at, 1); return; }
    target.due = civilDay(now) + INTERVALS[target.stage];
  }
  // Une phrase due réutilisée spontanément vaut un rappel réussi.
  function noticeUse(targets, said, now = Date.now()) {
    const words = " " + normalize(said) + " ";
    const used = dueTargets(targets, now).filter((t) => words.includes(" " + normalize(t.form) + " "));
    used.forEach((t) => reviewTarget(targets, t, true, now));
    return used.length;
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
      r.answers.length<=20 && r.answers.every(a=>a&&byId.has(a.id)&&typeof a.text==="string"&&a.text.length<=300&&
        (a.skip===true||a.text===""||byId.get(a.id).axis===4||[byId.get(a.id).answer,...byId.get(a.id).other].includes(a.text))) &&
      Array.isArray(r.queue)&&r.queue.length<=20&&r.queue.every(id=>byId.has(id)) &&
      Number.isInteger(r.target)&&r.target>=0&&r.target<8 &&
      r.answers.every((a,k)=>a.id===r.queue[k]&&(!a.skip||byId.get(a.id).axis===2)) &&
      (r.mode==="entry"?r.answers.every((a,k)=>byId.get(a.id).axis===schedule[k%5])&&
        (r.done?r.answers.length===20&&r.queue.length===20:r.answers.length<20&&r.queue.length===r.answers.length+1)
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

  globalThis.EloqaCore = {
    validStudy, readableLog, microphoneEvidence, clientTargets,
    mergeSpeech, isIOS, detectSilence, resolveVoiceAction, toWav16k, clientSessions, mergeSessions,
    levelOf, cefr, normalize, civilDay, scoreTrials, oralRadar, cleanTargets, addTarget,
    dueTargets, reviewTarget, noticeUse, plan, opener, liveSetup,
  };
})();
