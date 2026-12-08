/* Formats d'affichage des durées. */

export function fmtMinutes(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")}`;
  return `${m} min`;
}

export function fmtSpoken(ms) {
  const s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")}`;
  return `${m} min ${String(s % 60).padStart(2, "0")}`;
}

export function dayLabel(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return ["D", "L", "M", "M", "J", "V", "S"][d.getDay()];
}
