/* Synchro cloud légère via GitHub Gist privé (sans jamais exporter les clés secrètes). */

import { stripSecretsForExport } from "./state";

const GIST_FILENAME = "again-progress.json";
const GIST_API = "https://api.github.com/gists";

export async function pushStateToGist({ token, gistId, state }) {
  const cleanToken = (token || "").trim();
  if (!cleanToken) throw new Error("Renseigne un token GitHub (scope gist) pour synchroniser.");

  const payload = JSON.stringify(stripSecretsForExport(state), null, 2);
  const isUpdate = !!(gistId && gistId.trim());
  const url = isUpdate ? `${GIST_API}/${encodeURIComponent(gistId.trim())}` : GIST_API;

  const res = await fetch(url, {
    method: isUpdate ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${cleanToken}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      description: "AGAIN — Sauvegarde progression anglais (privée)",
      public: false,
      files: {
        [GIST_FILENAME]: { content: payload }
      }
    })
  });

  if (!res.ok) {
    let msg = "";
    try {
      const err = await res.json();
      msg = err?.message || "";
    } catch {}
    if (res.status === 401) throw new Error("Token GitHub invalide ou expiré.");
    if (res.status === 404) throw new Error("Gist introuvable : vérifie l'identifiant du Gist ou laisse vide pour en créer un nouveau.");
    throw new Error(`Erreur GitHub (${res.status}) ${msg}`.trim());
  }

  const data = await res.json();
  return {
    gistId: data.id,
    updatedAt: data.updated_at || new Date().toISOString()
  };
}

export async function pullStateFromGist({ token, gistId }) {
  const cleanToken = (token || "").trim();
  const cleanId = (gistId || "").trim();
  if (!cleanToken) throw new Error("Renseigne ton token GitHub (scope gist).");
  if (!cleanId) throw new Error("Renseigne l'identifiant du Gist à restaurer.");

  const res = await fetch(`${GIST_API}/${encodeURIComponent(cleanId)}`, {
    headers: {
      Authorization: `Bearer ${cleanToken}`,
      Accept: "application/vnd.github+json"
    }
  });

  if (!res.ok) {
    if (res.status === 401) throw new Error("Token GitHub invalide ou expiré.");
    if (res.status === 404) throw new Error("Gist introuvable : vérifie l'identifiant du Gist.");
    throw new Error(`Impossible de lire le Gist (${res.status}).`);
  }

  const data = await res.json();
  const file = data?.files?.[GIST_FILENAME] || Object.values(data?.files || {})[0];
  if (!file || !file.content) throw new Error("Le Gist ne contient aucune sauvegarde AGAIN.");

  let parsed;
  try {
    parsed = JSON.parse(file.content);
  } catch {
    throw new Error("Le contenu du Gist n'est pas un JSON valide.");
  }

  return {
    raw: parsed,
    updatedAt: data.updated_at || new Date().toISOString()
  };
}
