/* Utilitaires de dates, séries (streaks) et formatage de durées. */

export function todayISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(days, fromISO) {
  const base = fromISO ? new Date(`${fromISO}T12:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  return todayISO(base);
}

export function lastNDays(count, endISO = todayISO()) {
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    out.push(addDays(-i, endISO));
  }
  return out;
}

export function computeStreak(dates = [], today = todayISO()) {
  const clean = Array.from(
    new Set((dates || []).map((d) => String(d || "").slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
  ).sort((a, b) => (a < b ? 1 : -1));

  if (!clean.length) return { current: 0, best: 0, activeToday: false };

  const activeToday = clean[0] === today;
  const yesterday = addDays(-1, today);
  let current = 0;

  if (clean[0] === today || clean[0] === yesterday) {
    let cursor = clean[0];
    for (const d of clean) {
      if (d === cursor) {
        current++;
        cursor = addDays(-1, cursor);
      } else {
        break;
      }
    }
  }

  let best = 1;
  let run = 1;
  for (let i = 1; i < clean.length; i++) {
    if (clean[i] === addDays(-1, clean[i - 1])) {
      run++;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  return { current, best: Math.max(best, current), activeToday };
}

export function touchActivity(profile, today = todayISO()) {
  const list = Array.isArray(profile.activityDates) ? profile.activityDates : [];
  if (list.includes(today)) return profile;
  return { ...profile, activityDates: [...list, today].slice(-400) };
}

export function addActiveSeconds(profile, deltaSec, today = todayISO()) {
  const byDay = { ...(profile.activeSecondsByDay || {}) };
  byDay[today] = (byDay[today] || 0) + deltaSec;
  const keys = Object.keys(byDay).sort();
  if (keys.length > 90) {
    for (const k of keys.slice(0, keys.length - 90)) delete byDay[k];
  }
  return {
    ...profile,
    totalActiveSec: (profile.totalActiveSec || 0) + deltaSec,
    activeSecondsByDay: byDay
  };
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
}

export function formatSpoken(ms) {
  const s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min ${String(s % 60).padStart(2, "0")}`;
}

export function weekdayLetter(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return ["D", "L", "M", "M", "J", "V", "S"][d.getDay()];
}

export function greetingForNow(name) {
  const h = new Date().getHours();
  return {
    hello: h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir",
    name: (name || "").trim()
  };
}
