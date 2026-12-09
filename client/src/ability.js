/* ------------------------------------------------------------------ */
/* Niveau continu par domaine : grammaire, vocabulaire, écoute, oral.  */
/* Échelle : 0 = A2, 1 = A2+, 2 = B1, 3 = B1+, 4 = B2, 5 = B2+, 6 = C1. */
/* Chaque exercice déplace l'estimation (modèle de réponse à trois     */
/* paramètres, comme le bilan), chaque séance orale la rapproche du    */
/* niveau observé. Le bilan complet recale tout.                       */
/* Fichier sans dépendance : il est appelé depuis pedagogy.js.         */
/* ------------------------------------------------------------------ */

export const LEVELS = ["A2", "A2+", "B1", "B1+", "B2", "B2+", "C1"];
export const DOMAINS = [
  { key: "grammar", label: "Grammaire", weight: 0.2 },
  { key: "vocabulary", label: "Vocabulaire", weight: 0.25 },
  { key: "listening", label: "Écoute", weight: 0.2 },
  { key: "speaking", label: "Oral", weight: 0.35 },
];
const KEYS = DOMAINS.map((d) => d.key);
const SLOPE = 1.15;
const MIN_T = -0.5;
const MAX_T = 6.5;
const MAX_MOVE = 0.35;

const clampT = (t) => Math.max(MIN_T, Math.min(MAX_T, t));
const r2 = (x) => Math.round(x * 100) / 100;
export const levelIdx = (l) => Math.max(0, LEVELS.indexOf(l));
export const levelOf = (theta) => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, Math.round(theta)))];

/* Position dans le niveau : un niveau L couvre [L - 0,5 ; L + 0,5[. */
export function describeTheta(theta) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, Math.round(theta)));
  const pct = Math.max(0, Math.min(99, Math.round((theta - (idx - 0.5)) * 100)));
  return { level: LEVELS[idx], next: LEVELS[Math.min(LEVELS.length - 1, idx + 1)], pct, top: idx === LEVELS.length - 1 };
}

const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

/* ----------------------------- Création ---------------------------- */

export function initAbility(profile, today) {
  const diag = profile && profile.diag && profile.diag.history;
  const last = diag && diag.length ? diag[diag.length - 1] : null;
  const base = levelIdx((profile && profile.level) || "B1");
  const d = (theta, n) => ({ theta: r2(clampT(theta)), n });
  const domains = last
    ? {
        grammar: d(last.sections.grammar.theta ?? levelIdx(last.sections.grammar.level), last.sections.grammar.n || 10),
        vocabulary: d(last.sections.vocabulary.theta ?? levelIdx(last.sections.vocabulary.level), last.sections.vocabulary.n || 10),
        listening: d(last.sections.listening.theta ?? levelIdx(last.sections.listening.level), last.sections.listening.n || 10),
        speaking: d(levelIdx(last.sections.speaking.level), 8),
      }
    : { grammar: d(base, 2), vocabulary: d(base, 2), listening: d(base, 2), speaking: d(base, 2) };
  const a = { domains, history: {}, log: [], seen: {}, lastCheck: last ? last.date : null, started: today };
  return snapshot(a, today);
}

export function normalizeAbility(raw) {
  if (!raw || typeof raw !== "object" || !raw.domains || typeof raw.domains !== "object") return null;
  const domains = {};
  for (const k of KEYS) {
    const x = raw.domains[k];
    if (!x || typeof x.theta !== "number" || !Number.isFinite(x.theta)) return null;
    domains[k] = { theta: r2(clampT(x.theta)), n: Math.max(0, Math.round(Number(x.n) || 0)) };
  }
  const history = {};
  if (raw.history && typeof raw.history === "object") {
    Object.keys(raw.history)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort()
      .slice(-180)
      .forEach((d) => {
        const h = raw.history[d];
        if (h && typeof h === "object") {
          const clean = {};
          [...KEYS, "overall"].forEach((k) => {
            if (typeof h[k] === "number" && Number.isFinite(h[k])) clean[k] = h[k];
          });
          history[d] = clean;
        }
      });
  }
  const log = Array.isArray(raw.log)
    ? raw.log.filter((e) => e && typeof e.label === "string" && KEYS.includes(e.domain) && typeof e.delta === "number").slice(-40)
    : [];
  const seen = {};
  if (raw.seen && typeof raw.seen === "object") {
    Object.entries(raw.seen)
      .filter(([, v]) => /^\d{4}-\d{2}-\d{2}$/.test(v))
      .slice(-200)
      .forEach(([k, v]) => (seen[k] = v));
  }
  return {
    domains,
    history,
    log,
    seen,
    lastCheck: typeof raw.lastCheck === "string" ? raw.lastCheck : null,
    started: typeof raw.started === "string" ? raw.started : null,
  };
}

export const ensureAbility = (profile, today) => (profile.ability ? profile : { ...profile, ability: initAbility(profile, today) });

/* --------------------------- Calculs ------------------------------- */

export function overallTheta(a) {
  return r2(DOMAINS.reduce((s, d) => s + d.weight * a.domains[d.key].theta, 0));
}

function snapshot(a, today) {
  const row = {};
  KEYS.forEach((k) => (row[k] = a.domains[k].theta));
  row.overall = overallTheta(a);
  const history = { ...a.history, [today]: row };
  const dates = Object.keys(history).sort().slice(-180);
  const trimmed = {};
  dates.forEach((d) => (trimmed[d] = history[d]));
  return { ...a, history: trimmed };
}

function pushLog(a, today, domain, delta, label) {
  if (Math.abs(delta) < 0.005) return a;
  return { ...a, log: [...a.log, { date: today, domain, delta: r2(delta), label }].slice(-40) };
}

export function probCorrect(theta, b, guess = 0.25) {
  return guess + (1 - guess) / (1 + Math.exp(-SLOPE * (theta - b)));
}

/* Réponses à des questions de difficulté connue. items : [{ b, correct, guess }] */
export function applyItems(profile, domain, items, label, today) {
  if (!items.length) return profile;
  let a = ensureAbility(profile, today).ability;
  const d0 = a.domains[domain];
  let theta = d0.theta;
  let n = d0.n;
  for (const it of items) {
    const c = it.guess ?? 0.25;
    const p = probCorrect(theta, it.b, c);
    const grad = (SLOPE * ((it.correct ? 1 : 0) - p) * (p - c)) / (p * (1 - c));
    const step = Math.max(0.08, 0.6 / Math.sqrt(1 + n));
    theta = clampT(theta + step * grad);
    n += 1;
  }
  // Une seule série ne déplace jamais un domaine de plus d'un tiers de niveau : c'est la tendance qui compte.
  theta = Math.max(d0.theta - MAX_MOVE, Math.min(d0.theta + MAX_MOVE, theta));
  a = { ...a, domains: { ...a.domains, [domain]: { theta: r2(theta), n } } };
  a = pushLog(a, today, domain, theta - d0.theta, label);
  return { ...profile, ability: snapshot(a, today) };
}

/* Observation directe d'un niveau (séance orale analysée) : on rapproche l'estimation, sans la remplacer. */
export function applyObservation(profile, domain, observed, weight, label, today) {
  if (typeof observed !== "number" || !Number.isFinite(observed) || weight <= 0) return profile;
  let a = ensureAbility(profile, today).ability;
  const d0 = a.domains[domain];
  const w = Math.min(0.5, weight * Math.max(0.3, 3 / Math.sqrt(3 + d0.n)));
  const move = Math.max(-MAX_MOVE, Math.min(MAX_MOVE, w * (observed - d0.theta)));
  const theta = clampT(d0.theta + move);
  a = { ...a, domains: { ...a.domains, [domain]: { theta: r2(theta), n: d0.n + 1 } } };
  a = pushLog(a, today, domain, theta - d0.theta, label);
  return { ...profile, ability: snapshot(a, today) };
}

/* Mesure forte (partie du bilan complet) : elle prime sur l'estimation courante. */
export function applyMeasure(profile, domain, measured, label, today) {
  let a = ensureAbility(profile, today).ability;
  const d0 = a.domains[domain];
  const theta = clampT(d0.n >= 6 ? 0.25 * d0.theta + 0.75 * measured : measured);
  a = { ...a, domains: { ...a.domains, [domain]: { theta: r2(theta), n: Math.max(d0.n, 10) } } };
  a = pushLog(a, today, domain, theta - d0.theta, label);
  return { ...profile, ability: snapshot(a, today) };
}

/* Valeur d'un domaine il y a N jours (ou la plus ancienne connue). */
export function valueAgo(a, key, days, today) {
  const dates = Object.keys(a.history).sort();
  if (!dates.length) return null;
  const limit = dates.filter((d) => dayDiff(d, today) >= days);
  const d = limit.length ? limit[limit.length - 1] : dates[0];
  if (d === today && dates.length === 1) return null;
  const v = a.history[d] && a.history[d][key];
  return typeof v === "number" ? v : null;
}

export function series(a, key, days, today) {
  return Object.keys(a.history)
    .sort()
    .filter((d) => dayDiff(d, today) <= days)
    .map((d) => ({ date: d, v: a.history[d][key] }))
    .filter((x) => typeof x.v === "number");
}

/* Pente du niveau global, en niveaux par semaine, sur 6 semaines (régression linéaire). */
export function weeklySlope(a, today) {
  const pts = series(a, "overall", 42, today).map((x) => ({ x: -dayDiff(x.date, today), y: x.v }));
  if (pts.length < 3) return null;
  const span = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
  if (span < 14) return null;
  const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const num = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const den = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (!den) return null;
  return r2((num / den) * 7);
}

/* Date estimée d'arrivée au niveau visé selon le rythme mesuré (null si pas de progression mesurable). */
export function measuredEta(a, target, today) {
  const slope = weeklySlope(a, today);
  if (!slope || slope < 0.01) return null;
  const goal = levelIdx(target) - 0.5;
  const gap = goal - overallTheta(a);
  if (gap <= 0) return { reached: true, slope };
  const weeks = Math.ceil(gap / slope);
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return { reached: false, slope, weeks, date: d.toISOString().slice(0, 10) };
}

/* Domaine le plus faible par rapport aux autres : c'est là que l'effort rapporte le plus. */
export function weakestDomain(a) {
  return [...DOMAINS].sort((x, y) => a.domains[x.key].theta - a.domains[y.key].theta)[0];
}

/* Zone de progression : un cran au-dessus du niveau mesuré, ou au niveau si les derniers résultats sont faibles. */
export function challengeLevel(theta, recentSuccess = null) {
  const base = Math.round(theta);
  const step = recentSuccess == null ? 1 : recentSuccess >= 0.75 ? 1 : recentSuccess < 0.5 ? 0 : 1;
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, base + step))];
}

/* Point hebdomadaire : dû après 7 jours sans mesure objective. */
export function checkDue(a, today) {
  if (!a) return false;
  if (!a.lastCheck) return true;
  return dayDiff(a.lastCheck, today) >= 7;
}
