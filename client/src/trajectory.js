/* ------------------------------------------------------------------ */
/* Trajectoire et bilan du jour.                                       */
/* Heures : repères Cambridge English (heures d'apprentissage guidé,   */
/* cumulées depuis le début) : A2 180-200, B1 350-400, B2 500-600,     */
/* C1 700-800, soit environ 200 heures par niveau. Les niveaux « + »   */
/* sont placés à mi-chemin. Ce sont des repères moyens, pas une promesse. */
/* ------------------------------------------------------------------ */

import { VALID_LEVELS, toLocalISO, addDaysISO } from "./pedagogy.js";
import { buildWeaknessProfile } from "./weakness.js";
import { METRIC_DEFS, averageMetric } from "./metrics.js";
import { ensureAbility, overallTheta, measuredEta, describeTheta } from "./ability.js";

export const CUMULATIVE_HOURS = { A2: 190, "A2+": 282, B1: 375, "B1+": 462, B2: 550, "B2+": 650, C1: 750 };

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const monthLabel = (iso) => {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

const sessionDay = (s) => toLocalISO(new Date(s.date));

/* Minutes réellement pratiquées par jour sur les 14 derniers jours, jours sans pratique inclus,
   comptées depuis le premier jour d'activité de la période (un débutant n'est pas pénalisé). */
export function practicePace(profile, today) {
  const by = profile.activeSecondsByDay || {};
  let sec = 0;
  let span = 0;
  for (let i = 13; i >= 0; i--) {
    const v = by[addDaysISO(-i, today)] || 0;
    if (v > 0 && !span) span = i + 1;
    sec += v;
  }
  return span ? Math.round(sec / 60 / span) : 0;
}

/* Heures pratiquées depuis une date (limitées à l'historique conservé). */
export function hoursSince(profile, fromISO) {
  const by = profile.activeSecondsByDay || {};
  const sec = Object.entries(by)
    .filter(([d]) => !fromISO || d >= fromISO)
    .reduce((a, [, v]) => a + v, 0);
  return Math.round((sec / 3600) * 10) / 10;
}

/* Heures cumulées correspondant à un niveau continu : atteindre le niveau L, c'est franchir L - 0,5. */
export function hoursAt(theta) {
  const pts = VALID_LEVELS.map((l) => CUMULATIVE_HOURS[l]);
  const x = Math.max(0, Math.min(pts.length - 1, theta + 0.5));
  const i = Math.min(pts.length - 2, Math.floor(x));
  return pts[i] + (pts[i + 1] - pts[i]) * (x - i);
}

/* Paliers entre le niveau actuel et le niveau visé, avec dates estimées pour plusieurs rythmes.
   Avec theta (niveau continu mesuré), la position exacte dans le niveau est prise en compte. */
export function projectLevels({ level, target = "B2", doneHours = 0, minutesPerDay, today, rhythms = [20, 30, 45], theta = null }) {
  if (typeof theta === "number") {
    level = VALID_LEVELS[Math.max(0, Math.min(VALID_LEVELS.length - 1, Math.round(theta)))];
  }
  const from = VALID_LEVELS.indexOf(level);
  const to = VALID_LEVELS.indexOf(target);
  if (from < 0 || to < 0 || to <= from) return { steps: [], totalHours: 0 };
  const base = typeof theta === "number" ? hoursAt(theta) : CUMULATIVE_HOURS[level];
  if (typeof theta === "number") doneHours = 0;
  const pace = Math.max(5, minutesPerDay || 0);
  const steps = [];
  for (let i = from + 1; i <= to; i++) {
    const lvl = VALID_LEVELS[i];
    const hours = Math.max(0, Math.round(CUMULATIVE_HOURS[lvl] - base - doneHours));
    const dateAt = (min) => addDaysISO(Math.ceil((hours * 60) / min), today);
    steps.push({
      level: lvl,
      hours,
      date: dateAt(pace),
      byRhythm: rhythms.map((r) => ({ minutes: r, date: dateAt(r) })),
    });
  }
  return { steps, totalHours: steps.length ? steps[steps.length - 1].hours : 0, pace };
}

/* Temps estimé pour corriger une faiblesse : nombre de séances qui la travaillent, au rythme observé.
   Grammaire et mots : au moins quatre semaines, la durée des intervalles de révision (1, 3, 7, 16 jours). */
const NEEDED = { structure: 12, metric: 10, grammar: 8, vocab: 6, pron: 12 };
const MIN_WEEKS = { structure: 3, metric: 3, grammar: 4, vocab: 4, pron: 4 };
export function estimateWeeks(item, sessionsPerWeek) {
  const rate = Math.max(1, sessionsPerWeek || 0);
  const weeks = Math.max(MIN_WEEKS[item.kind] || 3, Math.ceil((NEEDED[item.kind] || 10) / rate));
  return weeks;
}

const AXES = [
  { id: "build", title: "Construire tes phrases" },
  { id: "words", title: "Trouver le mot juste" },
  { id: "grammar", title: "Grammaire" },
  { id: "flow", title: "Fluidité" },
  { id: "pron", title: "Prononciation" },
];

function axisOf(item) {
  if (item.kind === "pron") return "pron";
  if (item.kind === "vocab") return "words";
  if (item.kind === "structure") return ["vague_wording", "repetition"].some((k) => item.id.endsWith(k)) ? "words" : "build";
  if (item.kind === "grammar") return item.id.endsWith("lexical_choice") ? "words" : item.id.endsWith("register") ? "build" : "grammar";
  if (item.kind === "metric") return ["avgTurnWords", "linkersPer100"].includes(item.metricKey) ? "build" : ["diversity", "basicPer100"].includes(item.metricKey) ? "words" : "flow";
  return "build";
}

export function groupImprovements(weak, sessionsPerWeek) {
  return AXES.map((ax) => ({
    ...ax,
    items: weak.items
      .filter((w) => axisOf(w) === ax.id)
      .slice(0, 3)
      .map((w) => ({ ...w, weeks: estimateWeeks(w, sessionsPerWeek) })),
  })).filter((ax) => ax.items.length);
}

export function sessionsPerWeek(sessions, today) {
  const from = addDaysISO(-13, today);
  const n = sessions.filter((s) => !s.analysisFailed && sessionDay(s) >= from && sessionDay(s) <= today).length;
  return Math.round((n / 2) * 10) / 10;
}

/* Bilan complet du jour : ce qui a été fait, ce qui a progressé, ce qu'il faut améliorer, la trajectoire, demain. */
export function buildDayRecap(state, today) {
  const { profile, sessions, errors } = state;
  const todaySessions = sessions.filter((s) => sessionDay(s) === today);
  const analysed = todaySessions.filter((s) => !s.analysisFailed);
  const minutes = Math.round(((profile.activeSecondsByDay || {})[today] || 0) / 60);
  const words = todaySessions.reduce((a, s) => a + (s.wordCount || 0), 0);
  const spokenMin = Math.round(todaySessions.reduce((a, s) => a + (s.spokenMs || 0), 0) / 60000);
  const stats = ((profile.learning || {}).dayStats || {})[today] || {};
  const log = ((profile.learning || {}).dayLog || {})[today] || {};
  const active = minutes > 0 || todaySessions.length > 0 || Object.keys(stats).length > 0;

  /* Ce qui a progressé aujourd'hui, par rapport aux séances précédentes */
  const before = sessions.filter((s) => !s.analysisFailed && s.metrics && sessionDay(s) < today).slice(-5);
  const gains = [];
  if (analysed.some((s) => s.metrics) && before.length) {
    METRIC_DEFS.forEach((d) => {
      const now = averageMetric(analysed, d.key);
      const prev = averageMetric(before, d.key);
      if (now == null || prev == null || prev === 0) return;
      const better = d.higher ? now >= prev * 1.15 : now <= prev * 0.85;
      if (better) gains.push(`${d.label} : ${now} ${d.unit}, contre ${prev} en moyenne avant.`);
    });
  }
  const prevKeys = new Set(before.flatMap((s) => s.structureKeys || []));
  const todayKeys = new Set(analysed.flatMap((s) => s.structureKeys || []));
  const fixed = [...prevKeys].filter((k) => !todayKeys.has(k) && analysed.some((s) => Array.isArray(s.structureKeys)));
  const strengths = [...new Set(analysed.flatMap((s) => s.strengths || []))].slice(-3);
  const done = [];
  if (todaySessions.length) done.push(`${todaySessions.length} séance${todaySessions.length > 1 ? "s" : ""} orale${todaySessions.length > 1 ? "s" : ""}, ${words} mots${spokenMin ? `, ${spokenMin} min de parole` : ""}`);
  if (stats.reviews) done.push(`${stats.reviews} carte${stats.reviews > 1 ? "s" : ""} révisée${stats.reviews > 1 ? "s" : ""}, ${stats.reviewsOk || 0} réussie${(stats.reviewsOk || 0) > 1 ? "s" : ""}`);
  if (stats.lessons) done.push(`${stats.lessons} série${stats.lessons > 1 ? "s" : ""} d'exercices, ${stats.lessonsPassed || 0} validée${(stats.lessonsPassed || 0) > 1 ? "s" : ""} à 80 %`);
  if (stats.listenN) done.push(`écoute : ${Math.round((stats.listenScore / stats.listenN) * 100)} % de bonnes réponses`);

  /* Ce qu'il faut améliorer, structuré par domaine, avec un temps estimé */
  const weak = buildWeaknessProfile({ sessions, errors, vocabCards: profile.vocabCards || [], pronunciation: profile.pronunciation || [] });
  const spw = sessionsPerWeek(sessions, today);
  const groups = groupImprovements(weak, spw);
  const newErrorsToday = analysed.reduce((a, s) => a + (s.errorCount || 0), 0);
  const gapsToday = [...new Set(analysed.flatMap((s) => s.gapWords || []))];
  const prioritiesToday = analysed.length ? analysed[analysed.length - 1].priorities || [] : [];

  /* Trajectoire */
  const diag = (profile.diag && profile.diag.history) || [];
  const lastDiag = diag[diag.length - 1] || null;
  const level = lastDiag ? lastDiag.level : profile.level;
  const measuredOn = lastDiag ? lastDiag.date : profile.baseline ? profile.baseline.date : null;
  const pace = practicePace(profile, today);
  const doneHours = hoursSince(profile, measuredOn);
  const target = (state.settings && state.settings.targetLevel) || "B2";
  const ab = ensureAbility(profile, today).ability;
  const theta = overallTheta(ab);
  const traj = projectLevels({ theta, target, minutesPerDay: pace || state.settings.dailyGoalMin || 15, today });
  const eta = measuredEta(ab, target, today);

  /* Demain */
  const tomorrow = addDaysISO(1, today);
  const dueTomorrow =
    errors.filter((e) => e.status === "active" && e.nextReview <= tomorrow).length +
    (profile.vocabCards || []).filter((v) => v.status === "active" && v.nextReview <= tomorrow).length;
  const top = weak.top[0] || null;
  const plan = [];
  if (dueTomorrow) plan.push({ id: "review", text: `Réviser ${dueTomorrow} carte${dueTomorrow > 1 ? "s" : ""}, dont les mots qui t'ont manqué.` });
  if (top) plan.push({ id: "drills", text: `Atelier sur mesure : « ${top.title.toLowerCase()} ». ${top.advice}` });
  plan.push({ id: "speak", text: log.speak ? "Une nouvelle séance orale pour vérifier que la correction tient." : "Une séance orale de six minutes : c'est là que tout se mesure." });
  if (!log.listen) plan.push({ id: "listen", text: "L'écoute du jour, cinq minutes." });

  /* Phrase de conclusion : un fait réel, puis le prochain palier */
  const next = traj.steps[0] || null;
  let closing = "";
  if (!active) closing = "Rien de fait aujourd'hui : six minutes à l'oral suffisent pour ne pas casser le rythme.";
  else if (gains.length) closing = `Progrès mesuré aujourd'hui : ${gains[0].split(" :")[0].toLowerCase()}. C'est exactement ce qui fait passer un palier.`;
  else if (fixed.length) closing = "Un défaut de structure relevé avant n'est pas réapparu aujourd'hui : continue sur cette lancée.";
  else closing = `${minutes} minute${minutes > 1 ? "s" : ""} de travail aujourd'hui. La régularité compte plus que la durée : demain, même rythme.`;
  if (next) closing += ` Prochain palier, ${next.level} : environ ${next.hours} heures de pratique.`;

  return {
    today,
    active,
    minutes,
    words,
    spokenMin,
    sessionsCount: todaySessions.length,
    done,
    gains: gains.slice(0, 3),
    fixed,
    strengths,
    groups,
    weak,
    sessionsPerWeek: spw,
    newErrorsToday,
    gapsToday,
    prioritiesToday,
    trajectory: { ...traj, level: describeTheta(theta).level, theta, target, measuredOn, doneHours, pace, measured: Boolean(lastDiag), eta },
    plan: plan.slice(0, 4),
    closing,
  };
}

/* Texte brut du bilan, pour le copier ou le garder. */
export function recapToText(r) {
  const lines = [`Bilan du ${r.today}`, ""];
  if (r.done.length) lines.push("Fait aujourd'hui : " + r.done.join(" ; ") + ".");
  if (r.gains.length) lines.push("Progrès : " + r.gains.join(" "));
  if (r.strengths.length) lines.push("Points forts : " + r.strengths.join(" "));
  lines.push("", "À améliorer :");
  r.groups.forEach((g) => {
    lines.push(`${g.title} :`);
    g.items.forEach((w) => lines.push(`  ${w.title} (environ ${w.weeks} semaines) : ${w.advice}`));
  });
  if (r.trajectory.steps.length) {
    lines.push("", `Trajectoire depuis ${r.trajectory.level} :`);
    r.trajectory.steps.forEach((s) => lines.push(`  ${s.level} : environ ${s.hours} h, vers ${monthLabel(s.date)} à ${r.trajectory.pace} min par jour`));
  }
  lines.push("", "Demain :");
  r.plan.forEach((p, i) => lines.push(`  ${i + 1}. ${p.text}`));
  lines.push("", r.closing);
  return lines.join("\n");
}
