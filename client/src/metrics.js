/* ------------------------------------------------------------------ */
/* Mesures objectives de la parole, calculées sur la transcription.    */
/* Elles ne dépendent pas de Gemini : elles sont reproductibles et     */
/* permettent de suivre l'évolution d'une séance à l'autre.            */
/* Les repères sont des ordres de grandeur pour un oral spontané B2,   */
/* pas des normes officielles.                                         */
/* ------------------------------------------------------------------ */

const LINKERS = [
  "on the other hand", "as a result", "for example", "for instance", "in addition", "even though", "even if", "as long as", "so that", "in order to", "that's why", "which means",
  "because", "although", "though", "however", "whereas", "while", "therefore", "unless", "otherwise", "instead", "despite", "whether", "moreover", "since", "but", "so", "then", "finally", "first", "also",
];
const RELATIVES = ["which", "who", "whose", "where"];
const BASIC = ["very", "good", "bad", "thing", "things", "nice", "big", "stuff", "lot", "do", "does", "did", "make", "makes", "made", "get", "got"];
const FILLERS = ["uh", "um", "uhm", "erm", "er", "euh", "hmm", "mmm", "ah"];
const FRENCH = ["euh", "donc", "alors", "voilà", "voila", "bah", "ben", "oui", "mais", "parce", "c'est", "du coup", "en fait", "comment dire", "quoi"];

const tokenize = (t) =>
  String(t || "")
    .toLowerCase()
    .replace(/[^a-zà-ÿ'\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

function countPhrases(text, list) {
  let s = ` ${String(text || "").toLowerCase().replace(/[^a-zà-ÿ'\s]/g, " ").replace(/\s+/g, " ")} `;
  let n = 0;
  const found = [];
  for (const p of list) {
    const needle = ` ${p} `;
    let i = s.indexOf(needle);
    while (i > -1) {
      n++;
      found.push(p);
      s = `${s.slice(0, i)} ${"_".repeat(p.length)} ${s.slice(i + needle.length)}`;
      i = s.indexOf(needle);
    }
  }
  return { n, found };
}

/* Variété lexicale par fenêtre glissante (MATTR) : stable quelle que soit la longueur. */
export function lexicalDiversity(tokens, window = 40) {
  const words = tokens.filter((w) => !FILLERS.includes(w));
  if (words.length < 12) return null;
  if (words.length <= window) return new Set(words).size / words.length;
  let sum = 0;
  let n = 0;
  for (let i = 0; i + window <= words.length; i++) {
    sum += new Set(words.slice(i, i + window)).size / window;
    n++;
  }
  return sum / n;
}

const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

/* utterances : [{ transcript, durationMs, latencyMs }] */
export function computeSpeechMetrics(utterances = []) {
  const turns = utterances.filter((u) => u && String(u.transcript || "").trim());
  if (!turns.length) return null;
  const all = turns.map((u) => u.transcript).join(" ");
  const tokens = tokenize(all);
  const words = tokens.filter((w) => !FILLERS.includes(w)).length;
  if (!words) return null;
  const per100 = (k) => r1((k / words) * 100);
  const timed = turns.filter((u) => (u.durationMs || 0) > 1500);
  const timedWords = timed.reduce((a, u) => a + tokenize(u.transcript).length, 0);
  const timedMs = timed.reduce((a, u) => a + u.durationMs, 0);
  const linkers = countPhrases(all, LINKERS);
  const rel = countPhrases(all, RELATIVES);
  const basic = tokens.filter((w) => BASIC.includes(w)).length;
  const fillers = tokens.filter((w) => FILLERS.includes(w)).length;
  const french = countPhrases(all, FRENCH);
  const lengths = turns.map((u) => tokenize(u.transcript).length);
  return {
    words,
    turns: turns.length,
    wpm: timedMs > 5000 ? Math.round(timedWords / (timedMs / 60000)) : null,
    avgTurnWords: Math.round(words / turns.length),
    longestTurn: Math.max(...lengths),
    linkersPer100: per100(linkers.n),
    relativesPer100: per100(rel.n),
    diversity: r1((lexicalDiversity(tokens) || 0) * 100) || null,
    basicPer100: per100(basic),
    fillersPer100: per100(fillers),
    frenchLeaks: [...new Set(french.found)].slice(0, 6),
    linkersUsed: [...new Set(linkers.found)].slice(0, 10),
  };
}

/* Repères : valeur visée pour un oral B2 et sens (plus haut ou plus bas = mieux). */
export const METRIC_DEFS = [
  { key: "avgTurnWords", label: "Longueur des réponses", unit: "mots", target: 35, higher: true, hint: "Développe : idée, raison, exemple." },
  { key: "linkersPer100", label: "Connecteurs logiques", unit: "pour 100 mots", target: 5, higher: true, hint: "because, although, however, so, which..." },
  { key: "diversity", label: "Variété du vocabulaire", unit: "%", target: 72, higher: true, hint: "Évite de répéter les mêmes mots." },
  { key: "basicPer100", label: "Mots vagues", unit: "pour 100 mots", target: 4, higher: false, hint: "thing, good, very, do, make : cherche le mot précis." },
  { key: "wpm", label: "Débit", unit: "mots/min", target: 105, higher: true, hint: "Parle plus longtemps sans t'arrêter." },
  { key: "fillersPer100", label: "Hésitations", unit: "pour 100 mots", target: 3, higher: false, hint: "Remplace euh par une amorce : I think that, Let me see." },
];

export function metricStatus(def, value) {
  if (value == null) return "na";
  const ratio = def.higher ? value / def.target : def.target / Math.max(value, 0.1);
  if (ratio >= 1) return "ok";
  if (ratio >= 0.7) return "mid";
  return "low";
}

/* Moyenne d'une mesure sur une liste de séances (ignore les valeurs absentes). */
export function averageMetric(sessions, key) {
  const vals = sessions.map((s) => s.metrics && s.metrics[key]).filter((v) => typeof v === "number");
  if (!vals.length) return null;
  return r1(vals.reduce((a, b) => a + b, 0) / vals.length);
}
