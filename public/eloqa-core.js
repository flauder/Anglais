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

  globalThis.EloqaCore = {
    levelOf, cefr, normalize, civilDay, scoreTrials, oralRadar, cleanTargets, addTarget,
    dueTargets, reviewTarget, noticeUse, plan, opener, liveSetup,
  };
})();
