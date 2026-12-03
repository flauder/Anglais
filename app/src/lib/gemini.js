/* Client API Gemini : conversation, transcription verbatim, génération d'histoires, analyse et prononciation. */

import { AI_SKILL_KEYS, CATEGORIES, CATEGORY_KEYS, CEFR_LEVELS, PILLAR_TIERS } from "../data/curriculum";

export const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash"
];

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const HTTP_ERRORS = {
  400: "Requête refusée par Gemini.",
  401: "Clé API Gemini invalide.",
  403: "Accès refusé : vérifie ta clé API et ses restrictions de domaine.",
  404: "Modèle Gemini introuvable : choisis un autre modèle dans Réglages.",
  429: "Quota Gemini atteint. Patiente une minute.",
  500: "Gemini rencontre un problème temporaire.",
  503: "Gemini est surchargé. Réessaie dans un instant."
};

export const ANALYSIS_SCHEMA = {
  type: "OBJECT",
  properties: {
    level: { type: "STRING" },
    objectiveAchieved: { type: "BOOLEAN" },
    objectiveFeedbackFr: { type: "STRING" },
    pillars: {
      type: "OBJECT",
      properties: {
        grammar: { type: "STRING", enum: PILLAR_TIERS },
        vocabulary: { type: "STRING", enum: PILLAR_TIERS },
        fluency: { type: "STRING", enum: PILLAR_TIERS },
        comprehension: { type: "STRING", enum: PILLAR_TIERS }
      },
      required: ["grammar", "vocabulary", "fluency", "comprehension"]
    },
    skills: {
      type: "OBJECT",
      properties: Object.fromEntries(AI_SKILL_KEYS.map((k) => [k, { type: "STRING", enum: CEFR_LEVELS }])),
      required: AI_SKILL_KEYS
    },
    strengths: { type: "ARRAY", items: { type: "STRING" } },
    pronunciationTips: { type: "ARRAY", items: { type: "STRING" } },
    newWords: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          word: { type: "STRING" },
          meaningFr: { type: "STRING" },
          exampleEn: { type: "STRING" },
          drillCueFr: { type: "STRING" },
          context: { type: "STRING" },
          domain: { type: "STRING", enum: ["professional", "everyday", "idiomatic"] }
        },
        required: ["word", "meaningFr", "exampleEn", "drillCueFr", "domain"]
      }
    },
    verifiedTargetIds: { type: "ARRAY", items: { type: "STRING" } },
    verifiedVocabIds: { type: "ARRAY", items: { type: "STRING" } },
    errors: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          turnIndex: { type: "INTEGER" },
          ruleKey: { type: "STRING" },
          faultyText: { type: "STRING" },
          correctText: { type: "STRING" },
          reformulationChallenge: { type: "STRING" },
          category: { type: "STRING", enum: CATEGORY_KEYS },
          note: { type: "STRING" },
          drillCueFr: { type: "STRING" },
          drillTargetEn: { type: "STRING" }
        },
        required: ["ruleKey", "faultyText", "correctText", "category", "drillCueFr", "drillTargetEn"]
      }
    }
  },
  required: ["level", "objectiveAchieved", "objectiveFeedbackFr", "pillars", "errors", "verifiedTargetIds", "verifiedVocabIds"]
};

const STORY_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    chunks: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          fr: { type: "STRING" },
          en: { type: "STRING" }
        },
        required: ["fr", "en"]
      }
    }
  },
  required: ["title", "chunks"]
};

function thinkingConfigFor(model) {
  if (/2\.5-pro/i.test(model)) return { thinkingBudget: 512 };
  if (/2\.5-flash/i.test(model)) return { thinkingBudget: 0 };
  return null;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function callGemini({ apiKey, model, system, contents, jsonSchema, temperature = 0.75, signal }) {
  const key = (apiKey || "").trim();
  if (!key) throw new Error("Clé API Gemini manquante. Renseigne-la dans Réglages.");

  const chosen = model || GEMINI_MODELS[0];
  const generationConfig = {
    temperature: jsonSchema ? 0.2 : temperature,
    maxOutputTokens:
      /2\.5-pro/i.test(chosen) || (/gemini-3/i.test(chosen) && !/lite/i.test(chosen))
        ? 8192
        : jsonSchema
          ? 4096
          : 1024
  };
  const tc = thinkingConfigFor(chosen);
  if (tc) generationConfig.thinkingConfig = tc;
  if (jsonSchema) {
    generationConfig.responseMimeType = "application/json";
    generationConfig.responseSchema = jsonSchema;
  }

  const body = JSON.stringify({
    contents,
    systemInstruction: { parts: [{ text: system }] },
    generationConfig
  });

  const url = `${API_BASE}/${encodeURIComponent(chosen)}:generateContent`;

  async function doFetch(useQueryKey) {
    return fetch(useQueryKey ? `${url}?key=${encodeURIComponent(key)}` : url, {
      method: "POST",
      headers: useQueryKey
        ? { "Content-Type": "application/json" }
        : { "Content-Type": "application/json", "x-goog-api-key": key },
      body,
      signal
    });
  }

  let res;
  try {
    try {
      res = await doFetch(false);
    } catch (err) {
      if (err && err.name === "AbortError") throw err;
      res = await doFetch(true);
    }
    if ([429, 500, 503].includes(res.status)) {
      await wait(1500);
      res = await doFetch(false);
    }
  } catch (err) {
    if (err && err.name === "AbortError") throw new Error("Requête Gemini interrompue.");
    throw new Error("Connexion à Gemini impossible. Vérifie ton réseau.");
  }

  if (!res.ok) {
    let detail = "";
    try {
      const json = await res.json();
      detail = json?.error?.message || "";
    } catch {}
    throw new Error(`${HTTP_ERRORS[res.status] || `Erreur Gemini (${res.status}).`} ${detail}`.trim());
  }

  const data = await res.json();
  const cand = data?.candidates?.[0];
  const text = (cand?.content?.parts || []).map((p) => p.text || "").join("").trim();
  if (!text) {
    const reason = data?.promptFeedback?.blockReason || cand?.finishReason;
    throw new Error(reason ? `Gemini n'a pas produit de réponse (${reason}).` : "Réponse vide de Gemini.");
  }

  if (!jsonSchema) return text;

  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Gemini a renvoyé une réponse tronquée. Réessaie, ou choisis un autre modèle.");
  }
}

export async function transcribeAudio({ apiKey, model, wavBase64, signal }) {
  try {
    const out = await callGemini({
      apiKey,
      model,
      temperature: 0,
      signal,
      system:
        "You are a verbatim transcriber for an English learner. Transcribe exactly what is said, in English, including hesitations, repetitions and grammar mistakes. Never correct, translate or add anything. Output only the transcript, or nothing if there is no intelligible speech.",
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType: "audio/wav", data: wavBase64 } },
            { text: "Transcribe this audio." }
          ]
        }
      ]
    });
    return String(out || "").trim();
  } catch (err) {
    if (/Réponse vide|n'a pas produit/.test(err.message || "")) return "";
    throw err;
  }
}

export async function generateStory({ apiKey, model, level, brief, targets = [], seed = "", signal }) {
  const targetLine = targets.length
    ? ` Naturally require these structures somewhere in the story: ${targets.map((t) => `"${t.correctText}"`).join(", ")}.`
    : "";

  const res = await callGemini({
    apiKey,
    model,
    signal,
    temperature: 0.9,
    jsonSchema: STORY_SCHEMA,
    system:
      `You write short French stories that a French-speaking adult will translate aloud into English, one chunk at a time. Return a title (in French) and exactly 6 chunks. Each chunk has 'fr' (one or two natural spoken French sentences, 12 to 25 words) and 'en' (the natural English a native speaker would say, not word-for-word). The story must have a clear small plot with a beginning, a problem and an ending, and each chunk must continue the previous one. Learner CEFR level: ${level}. Aim at the level just above it, with everyday and workplace vocabulary and common French-to-English traps (depends on, since/for, make/do, prepositions, false friends).` +
      targetLine +
      ` Setting: ${brief}. Characters: ordinary people (a car dealership data manager, colleagues, family). Vary the story each time.` +
      (seed ? ` Variation seed: ${seed}.` : ""),
    contents: [{ role: "user", parts: [{ text: "Write the story." }] }]
  });

  const chunks = (res?.chunks || [])
    .map((c) => ({ fr: String(c?.fr || "").trim(), en: String(c?.en || "").trim() }))
    .filter((c) => c.fr && c.en)
    .slice(0, 6);

  if (chunks.length < 3) throw new Error("L'histoire générée est incomplète. Réessaie.");
  return { title: String(res?.title || "Histoire").trim() || "Histoire", chunks };
}

export function buildCoachSystemPrompt({ persona, correctionMode, theme, module, level, targets, vocab }) {
  const weakAreas = module.targetCategories.map((c) => CATEGORIES[c]).join(", ");
  const targetStr = targets.map((t) => `${t.ruleKey} (target: "${t.correctText}")`).join(" ; ");
  const vocabStr = vocab.map((v) => `"${v.word}"`).join(", ");
  const corrRule =
    correctionMode === "immediate"
      ? "If the user makes a major grammatical or French-transfer error, briefly recast the natural phrasing in one short clause before moving the conversation forward."
      : "Never interrupt, never teach, and never correct grammar explicitly during the dialogue; keep the conversation flowing naturally.";

  return [
    persona.prompt,
    "Speak only English. Avoid sounding like a questionnaire: react genuinely to what the user just said before asking your next open question.",
    "Length: two or three natural sentences maximum per turn, ending with one engaging question. No lists, no markdown, no emoji.",
    "The user is a French native speaker working on spoken English. If an answer is very short, ask him to develop it with an example.",
    corrRule,
    `Scenario context: ${theme.brief}.`,
    `Pedagogical session objective: ${module.objectivePrompt}`,
    `Current CEFR estimate: ${level}. Increase nuance and complexity when the user answers fluently.`,
    `Recurring weak areas to probe indirectly: ${weakAreas}.`,
    targetStr
      ? `CRITICAL VERIFICATION: steer the conversation naturally so the user has to produce structures matching: ${targetStr}. Never mention them explicitly.`
      : "",
    vocabStr
      ? `VOCABULARY ACTIVATION: create opportunities where the user can naturally reuse: ${vocabStr}. Never ask him to use the words explicitly.`
      : ""
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildAnalysisSystemPrompt({
  module,
  level,
  targets = [],
  vocab = [],
  placement = false,
  translation = false,
  pitch = false,
  hasAudioSample = false
}) {
  const grammarBlock = targets.length
    ? "GRAMMAR TARGETS TO VERIFY IN THIS TRANSCRIPT:\n" +
      targets
        .map(
          (t) =>
            `- ID: "${t.id}" | Rule: "${t.ruleKey}" | Avoid: "${t.faultyText || ""}" | Expected pattern: "${t.correctText}"`
        )
        .join("\n") +
      "\nONLY include an ID in verifiedTargetIds if the speaker actually produced a sentence requiring that structure AND used it accurately."
    : "No grammar targets pending verification (return an empty verifiedTargetIds).";

  const vocabBlock = vocab.length
    ? "VOCABULARY TARGETS TO VERIFY IN THIS TRANSCRIPT:\n" +
      vocab.map((v) => `- ID: "${v.id}" | Expression: "${v.word}" (${v.meaningFr || ""})`).join("\n") +
      "\nONLY include an ID in verifiedVocabIds if the speaker reused that exact word or expression naturally and accurately."
    : "No vocabulary targets pending verification (return an empty verifiedVocabIds).";

  const modeBlock = translation
    ? "This is a TRANSLATION EXERCISE: each 'Coach' line is a French sentence read aloud, followed by a natural English reference; the learner translated it aloud into English. Judge only the learner's English against the meaning of the French source and the reference. Alternative correct wordings are not errors. Flag French-transfer calques (word-for-word structures, false friends, wrong prepositions) as errors. Set objectiveAchieved to true when most sentences convey the right meaning in acceptable English, and objectiveFeedbackFr to a one-sentence French verdict."
    : pitch
      ? "This is a 60-SECOND EXECUTIVE PITCH exercise: the learner had one minute to deliver a structured spoken response in English to a French workplace prompt. Assess clarity, structure, conciseness and professional register. Set objectiveAchieved to true when the pitch is clear, structured and actionable, and objectiveFeedbackFr to a concise one-sentence French verdict."
      : placement
        ? "This is a PLACEMENT TEST made of four short spoken tasks (introduce yourself, tell about yesterday, give an opinion, imagine a situation). Be calibrated and conservative: do not inflate levels. Set objectiveAchieved to true and objectiveFeedbackFr to a one-sentence French summary of the starting point."
        : `Session pedagogical objective: "${module.title}". Success criteria: "${module.criteria}". Assess whether he achieved it (objectiveAchieved) and give a concise one-sentence verdict in French (objectiveFeedbackFr).`;

  const audioBlock = hasAudioSample
    ? "An audio recording sample of the learner speaking English is attached. Listen carefully to it and populate pronunciationTips with 1 or 2 concrete, actionable, encouraging tips in French focusing on high-impact French-speaker habits (e.g. 'th' sounds, aspirated 'h', word stress, vowel length, final '-ed' or '-s', rhythm/linking). Quote the exact word(s) heard."
    : "No audio is attached: ignore punctuation, casing and transcription noise, never invent pronunciation critiques, and return an empty pronunciationTips array.";

  return [
    "You are an expert English spoken diagnostic coach for a French professional.",
    audioBlock,
    "Rate four dimensions using strictly ['fragile', 'developing', 'solid', 'mastered'] based on evidence: grammar, vocabulary, fluency, comprehension.",
    modeBlock,
    "Also rate seven skills with a CEFR level each (A2, A2+, B1, B1+, B2, B2+, C1) in the skills object: construction (sentences built without visible searching, automatic structures such as I want to, I think that, It depends on), grammar, vocabulary (range and precision), idiomatic (natural expressions and collocations), fluency (flow, hesitations, repairs), argumentation (opinion, nuance, examples), comprehension (relevance of answers to what the coach said).",
    "Report at most 5 real language errors, most damaging first. Assign a canonical snake_case ruleKey to group recurring mistakes (for example depend_of_instead_of_on, want_that_instead_of_want_to).",
    "For each error provide drillCueFr (a French sentence he must translate aloud), drillTargetEn (the natural English target) and reformulationChallenge (a short French instruction asking him to rephrase the idea in a more natural or professional register).",
    "Extract up to 4 useful words or idiomatic expressions into newWords with word, meaningFr, exampleEn, drillCueFr, context and domain.",
    "Write all French fields in clear, direct French.",
    `Conservative baseline CEFR level: ${level}.`,
    grammarBlock,
    vocabBlock
  ].join("\n");
}

export function formatTranscriptForAnalysis(pairs) {
  return pairs
    .map((pair, idx) => {
      const promptLine = pair.prompt ? `Coach: ${pair.prompt}\n` : "";
      return `Turn ${idx + 1}:\n${promptLine}Learner: ${pair.utterance.transcript}`;
    })
    .join("\n\n");
}
