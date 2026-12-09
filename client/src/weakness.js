/* ------------------------------------------------------------------ */
/* Carte des faiblesses : ce qui freine vraiment, séance après séance. */
/* Sources : structure relevée par Gemini à chaque prise de parole,    */
/* erreurs actives, mesures objectives, mots qui ont manqué.           */
/* Sortie : faiblesses classées avec preuve, tendance, unité conseillée */
/* et consignes pour orienter le coach à la séance suivante.           */
/* ------------------------------------------------------------------ */

import { CATEGORIES } from "./pedagogy.js";
import { METRIC_DEFS, metricStatus, averageMetric } from "./metrics.js";

export const STRUCTURE_PATTERNS = {
  short_sentences: { frames: ["..., which means that ...", "..., because ...", "What I mean is that ..."], label: "Phrases courtes et juxtaposées", advice: "Relie deux idées dans une même phrase avec because, which ou although.", unit: "u10", coach: "Ask questions that require linking two ideas in one sentence; when he answers in short isolated sentences, ask him why or what happened next." },
  missing_connectors: { frames: ["First, ... Then, ... As a result, ...", "However, ...", "That's why ..."], label: "Peu de connecteurs logiques", advice: "Structure ta réponse : first, then, however, so, as a result.", unit: "u09", coach: "Invite him to compare, contrast and conclude so that he needs however, although, so and as a result." },
  no_development: { frames: ["The main reason is that ...", "For example, last month ...", "In practice, this means that ..."], label: "Idées non développées", advice: "Pour chaque idée : une raison, puis un exemple concret.", unit: "u06", coach: "After each answer, ask for a concrete example or a reason until he develops his ideas spontaneously." },
  word_order: { frames: ["I usually + verb + object + place + time.", "We sent the report to the client yesterday.", "I have worked here for ten years."], label: "Ordre des mots calqué sur le français", advice: "Sujet, verbe, complément, puis lieu et temps.", unit: "u01", coach: "Ask him to describe concrete actions with time and place details." },
  missing_subject_verb: { frames: ["It is important to ...", "There is a risk that ...", "I think that ..."], label: "Sujet ou verbe manquant", advice: "Chaque phrase anglaise a un sujet et un verbe : It is, There is, I think that.", unit: "u01", coach: "Ask for descriptions and opinions that require It is, There is and I think that." },
  french_structure: { frames: ["I'd like you to ...", "It depends on ...", "I've been working on this for ..."], label: "Tournures traduites du français", advice: "Pense en blocs anglais tout faits plutôt que de traduire.", unit: "u04", coach: "Use situations where French speakers usually translate literally (preferences, needs, opinions, durations)." },
  run_on: { frames: ["My main point is that ...", "To put it simply, ...", "So, to sum up, ..."], label: "Phrases interminables sans structure", advice: "Une idée par phrase, puis un connecteur pour enchaîner.", unit: "u09", coach: "Ask him to summarise his point in two sentences, then to explain it." },
  tense_inconsistency: { frames: ["Last year, we launched ...", "Since then, we have ...", "Now we are ..."], label: "Temps qui changent dans un récit", advice: "Raconte au prétérit, relie au présent avec le present perfect.", unit: "u05", coach: "Ask him to tell stories about past projects with dates, then what has changed since." },
  question_form: { frames: ["Could you tell me ...?", "What do you think about ...?", "How long have you been ...?"], label: "Questions mal construites", advice: "do, does, did avant le sujet ; ordre normal dans une question indirecte.", unit: "u03", coach: "Swap roles regularly so that he has to ask you several questions." },
  repetition: { frames: ["The main issue is ...", "It turned out to be ...", "What really matters is ..."], label: "Mêmes mots et tournures répétés", advice: "Varie : verbes précis, synonymes, verbes à particule.", unit: "u08", coach: "Encourage precise verbs by asking him to describe processes and problems in detail." },
  vague_wording: { frames: ["The main issue is ...", "It is a reliable ...", "We need to carry out / set up ..."], label: "Mots vagues (thing, good, do, make)", advice: "Remplace par le mot précis : issue, reliable, carry out, set up.", unit: "u08", coach: "When he uses vague words, ask what exactly he means." },
};
export const STRUCTURE_KEYS = Object.keys(STRUCTURE_PATTERNS);

const CATEGORY_UNIT = {
  reflex_pattern: "u02",
  french_transfer: "u04",
  tense_aspect: "u05",
  article_determiner: "u01",
  preposition: "u04",
  lexical_choice: "u08",
  register: "u09",
  sentence_structure: "u10",
};

const METRIC_UNIT = { avgTurnWords: "u06", linkersPer100: "u09", diversity: "u08", basicPer100: "u08", wpm: "u02", fillersPer100: "u02" };
const METRIC_COACH = {
  avgTurnWords: "His answers are short: ask open follow-up questions (why, how, for example) until he speaks for 30 seconds or more.",
  linkersPer100: "He rarely links ideas: create questions that require cause, consequence and contrast.",
  diversity: "His vocabulary is repetitive: invite more precise descriptions.",
  basicPer100: "He overuses vague words such as thing, good, do and make: ask what exactly he means.",
  wpm: "His speech rate is slow: keep questions simple and familiar so he can speak continuously.",
  fillersPer100: "He hesitates a lot: give him time and short, concrete questions.",
};

const analysed = (sessions) => sessions.filter((s) => !s.analysisFailed && (s.wordCount || 0) >= 20).sort((a, b) => (a.date < b.date ? -1 : 1));

function trendOf(recentRate, olderRate) {
  if (olderRate == null) return "nouveau";
  if (recentRate < olderRate * 0.7) return "mieux";
  if (recentRate > olderRate * 1.3) return "moins bien";
  return "stable";
}

export function buildWeaknessProfile({ sessions = [], errors = [], vocabCards = [], pronunciation = [] } = {}) {
  const list = analysed(sessions).slice(-12);
  const recent = list.slice(-4);
  const older = list.slice(0, -4);
  const items = [];

  /* 1. Structure */
  const withStruct = list.filter((s) => Array.isArray(s.structureKeys));
  STRUCTURE_KEYS.forEach((key) => {
    const hits = withStruct.filter((s) => s.structureKeys.includes(key));
    if (!hits.length) return;
    const r = recent.filter((s) => (s.structureKeys || []).includes(key)).length / Math.max(1, recent.filter((s) => Array.isArray(s.structureKeys)).length);
    const oWith = older.filter((s) => Array.isArray(s.structureKeys));
    const o = oWith.length ? oWith.filter((s) => s.structureKeys.includes(key)).length / oWith.length : null;
    const p = STRUCTURE_PATTERNS[key];
    items.push({
      id: `structure:${key}`,
      kind: "structure",
      title: p.label,
      evidence: `Relevé dans ${hits.length} de tes ${withStruct.length} dernières séances analysées.`,
      advice: p.advice,
      unitId: p.unit,
      coach: p.coach,
      trend: trendOf(r, o),
      score: hits.length * 2 + r * 4,
    });
  });

  /* 2. Grammaire : erreurs encore actives */
  const live = errors.filter((e) => e.status === "active" || e.status === "to_verify_live");
  const byCat = {};
  live.forEach((e) => {
    if (String(e.id || "").startsWith("seed_") && !(e.recurrenceCount > 0)) return;
    const c = byCat[e.category] || { n: 0, rec: 0, examples: [] };
    c.n++;
    c.rec += e.recurrenceCount || 0;
    if (c.examples.length < 2) c.examples.push(e.correctText);
    byCat[e.category] = c;
  });
  Object.entries(byCat).forEach(([cat, c]) => {
    items.push({
      id: `grammar:${cat}`,
      kind: "grammar",
      title: CATEGORIES[cat] || cat,
      evidence: `${c.n} erreur${c.n > 1 ? "s" : ""} encore active${c.n > 1 ? "s" : ""}${c.rec ? `, ${c.rec} récidive${c.rec > 1 ? "s" : ""}` : ""}.`,
      advice: c.examples.length ? `Modèle à retenir : ${c.examples[0]}` : "Revois les cartes de cette catégorie.",
      unitId: CATEGORY_UNIT[cat] || null,
      coach: `Probe ${CATEGORIES[cat] || cat} indirectly.`,
      trend: c.rec > 0 ? "récurrent" : "stable",
      score: c.n + c.rec * 2,
    });
  });

  /* 3. Mesures objectives (moyenne des 3 dernières séances).
     Si la même faiblesse est déjà relevée côté structure, la mesure vient l'étayer au lieu de faire doublon. */
  const last3 = list.slice(-3);
  const prev = list.slice(-8, -3);
  const METRIC_TO_STRUCT = { basicPer100: ["vague_wording"], linkersPer100: ["missing_connectors"], avgTurnWords: ["short_sentences", "no_development"], diversity: ["repetition"] };
  METRIC_DEFS.forEach((def) => {
    const v = averageMetric(last3, def.key);
    const st = metricStatus(def, v);
    if (st === "ok" || st === "na") return;
    const twin = items.find((x) => x.kind === "structure" && (METRIC_TO_STRUCT[def.key] || []).some((k) => x.id === `structure:${k}`));
    if (twin) {
      twin.evidence += ` Mesuré : ${v} ${def.unit} (repère B2 : ${def.higher ? "au moins" : "au plus"} ${def.target}).`;
      twin.score += st === "low" ? 2 : 1;
      return;
    }
    const pv = averageMetric(prev, def.key);
    const better = pv == null ? "nouveau" : def.higher ? (v > pv * 1.1 ? "mieux" : v < pv * 0.9 ? "moins bien" : "stable") : v < pv * 0.9 ? "mieux" : v > pv * 1.1 ? "moins bien" : "stable";
    items.push({
      id: `metric:${def.key}`,
      kind: "metric",
      title: def.label,
      evidence: `${v} ${def.unit} en moyenne, repère B2 : ${def.higher ? "au moins" : "au plus"} ${def.target}.`,
      advice: def.hint,
      unitId: METRIC_UNIT[def.key] || null,
      coach: METRIC_COACH[def.key],
      trend: better,
      score: st === "low" ? 5 : 3,
      metricKey: def.key,
    });
  });

  /* 4. Mots qui ont manqué */
  const gaps = vocabCards
    .filter((v) => v.gap && v.status !== "extinct")
    .sort((a, b) => ((a.firstSeen || "") < (b.firstSeen || "") ? 1 : -1));
  if (gaps.length >= 2) {
    items.push({
      id: "vocab:gaps",
      kind: "vocab",
      title: "Mots qui te manquent à l'oral",
      evidence: `${gaps.length} mot${gaps.length > 1 ? "s" : ""} ou expression${gaps.length > 1 ? "s" : ""} relevé${gaps.length > 1 ? "s" : ""} pendant tes séances, pas encore acquis.`,
      advice: `À réemployer : ${gaps.slice(0, 4).map((g) => g.word).join(", ")}.`,
      unitId: null,
      coach: `Create natural opportunities for him to reuse: ${gaps.slice(0, 5).map((g) => `"${g.word}"`).join(", ")}.`,
      trend: "à travailler",
      score: Math.min(6, gaps.length),
    });
  }

  /* 5. Prononciation (analyses audio, indicatives) */
  const pr = pronunciation.slice(-5);
  if (pr.length >= 2) {
    const avg = Math.round(pr.reduce((a, x) => a + x.score, 0) / pr.length);
    if (avg < 80) {
      const counts = {};
      pr.forEach((x) => (x.words || []).forEach((w) => (counts[w.toLowerCase()] = (counts[w.toLowerCase()] || 0) + 1)));
      const words = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w]) => w);
      const first = pr[0].score;
      const lastS = pr[pr.length - 1].score;
      items.push({
        id: "pron:score",
        kind: "pron",
        title: "Prononciation",
        evidence: `${avg} sur 100 en moyenne sur tes ${pr.length} dernières analyses audio (indicatif).`,
        advice: words.length ? `Mots à retravailler : ${words.join(", ")}. Écoute, répète lentement, puis à vitesse normale.` : "Répète la version améliorée en imitant le rythme et l'accent tonique.",
        unitId: null,
        coach: words.length ? `Naturally use these words he mispronounces so he practises them: ${words.join(", ")}.` : "",
        trend: lastS > first + 5 ? "mieux" : lastS < first - 5 ? "moins bien" : "stable",
        score: avg < 65 ? 5 : 3,
      });
    }
  }

  items.sort((a, b) => b.score - a.score);
  return {
    items,
    top: items.slice(0, 3),
    gaps: gaps.slice(0, 12),
    sessionsAnalysed: list.length,
    hasData: list.length > 0 || live.length > 0,
  };
}

/* Consignes pour le coach de la prochaine séance. */
export function coachFocus(profile) {
  if (!profile || !profile.top.length) return "";
  return profile.top.map((w) => w.coach).filter(Boolean).join(" ");
}

/* Bonus par unité pour orienter le parcours vers les vraies faiblesses. */
export function unitBoost(profile) {
  const boost = {};
  (profile ? profile.items : []).forEach((w, i) => {
    if (!w.unitId) return;
    boost[w.unitId] = (boost[w.unitId] || 0) + Math.max(1, 6 - i);
  });
  return boost;
}

/* Raison lisible pour laquelle une unité est conseillée. */
export function unitReason(profile, unitId) {
  const w = profile && profile.items.find((x) => x.unitId === unitId);
  return w ? w.title : null;
}

/* Formules utiles pour préparer une prise de parole : d'abord celles qui ciblent tes faiblesses. */
export function prepFrames(profile) {
  const out = [];
  (profile ? profile.items : [])
    .filter((w) => w.kind === "structure")
    .forEach((w) => {
      const key = w.id.split(":")[1];
      (STRUCTURE_PATTERNS[key] ? STRUCTURE_PATTERNS[key].frames : []).forEach((f) => {
        if (!out.includes(f)) out.push(f);
      });
    });
  ["Let me start with ...", "The main reason is that ...", "So, to sum up, ..."].forEach((f) => {
    if (!out.includes(f)) out.push(f);
  });
  return out.slice(0, 4);
}
