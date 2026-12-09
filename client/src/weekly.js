/* Point hebdomadaire : 8 questions adaptatives, sans reprendre celles vues depuis 4 semaines. */
import { GRAMMAR_ITEMS, VOCAB_ITEMS, LISTENING_ITEMS } from "./bank.js";
import { pickNextItem } from "./assess.js";
import { applyItems, ensureAbility, levelIdx } from "./ability.js";

export const CHECK_SEQUENCE = ["grammar", "vocabulary", "listening", "grammar", "vocabulary", "listening", "grammar", "vocabulary"];
export const BANKS = { grammar: GRAMMAR_ITEMS, vocabulary: VOCAB_ITEMS, listening: LISTENING_ITEMS };

const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

/* Question suivante pour un domaine, au niveau estimé du moment, en évitant les questions récentes. */
export function nextCheckItem(profile, domain, askedIds, today, rng = Math.random) {
  const a = ensureAbility(profile, today).ability;
  const recent = Object.entries(a.seen || {})
    .filter(([, d]) => dayDiff(d, today) < 28)
    .map(([id]) => id);
  const bank = BANKS[domain];
  let pool = bank.filter((it) => !recent.includes(it.id));
  if (pool.length < 4) pool = bank;
  return pickNextItem(pool, askedIds, a.domains[domain].theta, rng);
}

/* Applique une réponse au profil (niveau continu) : utilisé à chaque question pour adapter la suivante. */
export function applyCheckAnswer(profile, item, correct, today) {
  const domain = item.skill === "comprehension" ? "listening" : item.skill;
  return applyItems(profile, domain, [{ b: levelIdx(item.lvl), correct, guess: 0.25 }], "Point hebdo", today);
}

/* Fin du point : regroupe le journal par domaine et note les questions vues. */
export function finishCheck(profileBefore, profileAfter, answers, today) {
  const a = profileAfter.ability;
  const seen = { ...(a.seen || {}) };
  answers.forEach((x) => (seen[x.id] = today));
  // Remplace les entrées « Point hebdo » question par question par une entrée par domaine.
  const kept = a.log.filter((e) => !(e.date === today && e.label === "Point hebdo"));
  const byDomain = {};
  answers.forEach((x) => {
    const d = x.domain;
    byDomain[d] = byDomain[d] || { ok: 0, n: 0 };
    byDomain[d].n++;
    if (x.correct) byDomain[d].ok++;
  });
  const before = profileBefore.ability ? profileBefore.ability.domains : a.domains;
  const extra = Object.entries(byDomain).map(([d, v]) => ({
    date: today,
    domain: d,
    delta: Math.round((a.domains[d].theta - before[d].theta) * 100) / 100,
    label: `Point hebdo : ${v.ok} sur ${v.n}`,
  }));
  return { ...profileAfter, ability: { ...a, seen, lastCheck: today, log: [...kept, ...extra].slice(-40) } };
}
