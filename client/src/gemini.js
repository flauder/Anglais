import { CATEGORY_KEYS, CATEGORIES, SKILL_KEYS_FROM_AI } from "./pedagogy.js";
import { STRUCTURE_KEYS } from "./weakness.js";

// Gemini 2.5 n'est plus proposé aux nouveaux comptes : la série 3.5 est la référence.
export const MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash"];

const API_ROOT = "https://generativelanguage.googleapis.com/v1beta/models";

export const THEMES = [
  { id: "work", label: "Travail", brief: "his job, team, projects, data and transformation work" },
  { id: "meeting", label: "Réunion", brief: "a business meeting: status updates, disagreement, decisions, trade-offs" },
  { id: "interview", label: "Entretien", brief: "a job interview for a senior data and operations leadership role" },
  { id: "travel", label: "Voyage", brief: "travel: airports, hotels, directions, solving problems abroad" },
  { id: "daily", label: "Quotidien", brief: "everyday life: family, weekends, food, sport, small talk" },
  { id: "free", label: "Libre", brief: "anything he wants to talk about, let him lead" },
];

const TIER_ENUM = ["fragile", "developing", "solid", "mastered"];
const CEFR_ENUM = ["A2", "A2+", "B1", "B1+", "B2", "B2+", "C1"];

export const ANALYSIS_SCHEMA = {
  type: "OBJECT",
  properties: {
    level: { type: "STRING" },
    objectiveAchieved: { type: "BOOLEAN" },
    objectiveFeedbackFr: { type: "STRING" },
    pillars: {
      type: "OBJECT",
      properties: {
        grammar: { type: "STRING", enum: TIER_ENUM },
        vocabulary: { type: "STRING", enum: TIER_ENUM },
        fluency: { type: "STRING", enum: TIER_ENUM },
        comprehension: { type: "STRING", enum: TIER_ENUM },
      },
      required: ["grammar", "vocabulary", "fluency", "comprehension"],
    },
    skills: {
      type: "OBJECT",
      properties: Object.fromEntries(SKILL_KEYS_FROM_AI.map((k) => [k, { type: "STRING", enum: CEFR_ENUM }])),
      required: SKILL_KEYS_FROM_AI,
    },
    strengths: { type: "ARRAY", items: { type: "STRING" } },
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
          domain: { type: "STRING", enum: ["professional", "everyday", "idiomatic"] },
        },
        required: ["word", "meaningFr", "exampleEn", "drillCueFr", "domain"],
      },
    },
    verifiedTargetIds: { type: "ARRAY", items: { type: "STRING" } },
    verifiedVocabIds: { type: "ARRAY", items: { type: "STRING" } },
    structure: {
      type: "OBJECT",
      properties: {
        verdictFr: { type: "STRING" },
        keys: { type: "ARRAY", items: { type: "STRING", enum: STRUCTURE_KEYS } },
        examples: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: { key: { type: "STRING", enum: STRUCTURE_KEYS }, said: { type: "STRING" }, better: { type: "STRING" } },
            required: ["key", "said", "better"],
          },
        },
      },
      required: ["verdictFr", "keys", "examples"],
    },
    lexicalGaps: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { said: { type: "STRING" }, better: { type: "STRING" }, meaningFr: { type: "STRING" }, exampleEn: { type: "STRING" }, cueFr: { type: "STRING" } },
        required: ["said", "better", "meaningFr", "exampleEn", "cueFr"],
      },
    },
    betterVersion: {
      type: "OBJECT",
      properties: { said: { type: "STRING" }, better: { type: "STRING" }, whyFr: { type: "STRING" } },
      required: ["said", "better", "whyFr"],
    },
    priorities: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { titleFr: { type: "STRING" }, whyFr: { type: "STRING" }, howFr: { type: "STRING" } },
        required: ["titleFr", "whyFr", "howFr"],
      },
    },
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
          drillTargetEn: { type: "STRING" },
        },
        required: ["ruleKey", "faultyText", "correctText", "category", "drillCueFr", "drillTargetEn"],
      },
    },
  },
  required: ["level", "objectiveAchieved", "objectiveFeedbackFr", "pillars", "errors", "verifiedTargetIds", "verifiedVocabIds", "structure", "lexicalGaps", "betterVersion", "priorities"],
};

const HINTS = {
  400: "Requête refusée par Gemini.",
  401: "Clé API Gemini invalide.",
  403: "Accès refusé : vérifie ta clé API et ses restrictions de domaine.",
  404: "Modèle Gemini introuvable : choisis un autre modèle dans Réglages.",
  429: "Quota Gemini atteint. Patiente une minute.",
  500: "Gemini rencontre un problème temporaire.",
  503: "Gemini est surchargé. Réessaie dans un instant.",
};

/* Paramètres selon la génération du modèle.
   Gemini 3.x : la température est ignorée et sera refusée à terme ; la profondeur de réflexion se règle
   avec thinkingLevel (minimal, low, medium, high) et ses jetons s'ajoutent à la sortie : marge large. */
export function isGemini3(model) {
  return /gemini-3/i.test(model || "");
}

export function buildGenerationConfig({ model, jsonSchema, temperature = 0.75, thinking = null, maxTokens = null }) {
  const g3 = isGemini3(model);
  const cfg = {};
  if (g3) {
    cfg.maxOutputTokens = maxTokens || (jsonSchema ? 16384 : 4096);
    const level = thinking || (jsonSchema ? "low" : "minimal");
    cfg.thinkingConfig = { thinkingLevel: level };
  } else {
    cfg.temperature = jsonSchema ? 0.2 : temperature;
    cfg.maxOutputTokens = maxTokens || (/2\.5-pro/i.test(model) ? 8192 : jsonSchema ? 6144 : 1024);
    if (/2\.5-pro/i.test(model)) cfg.thinkingConfig = { thinkingBudget: 512 };
    else if (/2\.5-flash/i.test(model)) cfg.thinkingConfig = { thinkingBudget: 0 };
  }
  if (jsonSchema) {
    cfg.responseMimeType = "application/json";
    cfg.responseSchema = jsonSchema;
  }
  return cfg;
}

/* Extrait l'objet JSON d'une réponse (blocs de code, texte autour). */
export function parseJsonLoose(text) {
  const clean = String(text || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
    const a = clean.indexOf("{");
    const b = clean.lastIndexOf("}");
    if (a > -1 && b > a) return JSON.parse(clean.slice(a, b + 1));
    throw new Error("json");
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function callGemini({ apiKey, model, system, contents, jsonSchema, temperature = 0.75, thinking = null, signal }) {
  const key = (apiKey || "").trim();
  if (!key) throw new Error("Clé API Gemini manquante. Renseigne-la dans Réglages.");
  const chosen = model || MODELS[0];
  const url = `${API_ROOT}/${encodeURIComponent(chosen)}:generateContent`;

  async function post(generationConfig, useQueryKey = false) {
    const body = JSON.stringify({ contents, systemInstruction: { parts: [{ text: system }] }, generationConfig });
    return fetch(useQueryKey ? `${url}?key=${encodeURIComponent(key)}` : url, {
      method: "POST",
      headers: useQueryKey ? { "Content-Type": "application/json" } : { "Content-Type": "application/json", "x-goog-api-key": key },
      body,
      signal,
    });
  }

  async function send(generationConfig) {
    let res;
    try {
      try {
        res = await post(generationConfig);
      } catch (err) {
        if (err && err.name === "AbortError") throw err;
        res = await post(generationConfig, true);
      }
      // Surcharge ou quota momentané : deux nouvelles tentatives espacées.
      for (const wait of [1500, 4000]) {
        if (![429, 500, 503].includes(res.status)) break;
        await sleep(wait);
        res = await post(generationConfig);
      }
    } catch (err) {
      if (err && err.name === "AbortError") throw new Error("Requête Gemini interrompue.");
      throw new Error("Connexion à Gemini impossible. Vérifie ton réseau.");
    }
    return res;
  }

  let config = buildGenerationConfig({ model: chosen, jsonSchema, temperature, thinking });
  let res = await send(config);

  // Paramètre de réflexion refusé par ce modèle : on réessaie sans.
  if (res.status === 400 && config.thinkingConfig) {
    let detail = "";
    try {
      detail = JSON.stringify(await res.clone().json());
    } catch {
      /* corps non JSON */
    }
    if (/think/i.test(detail)) {
      const { thinkingConfig, ...rest } = config;
      config = rest;
      res = await send(config);
    }
  }

  if (!res.ok) {
    let detail = "";
    try {
      const errData = await res.json();
      detail = errData && errData.error && errData.error.message ? errData.error.message : "";
    } catch {
      /* corps non JSON */
    }
    throw new Error(`${HINTS[res.status] || `Erreur Gemini (${res.status}).`}${detail ? ` ${detail}` : ""}`.trim());
  }

  const read = async (r) => {
    const data = await r.json();
    const candidate = data && data.candidates && data.candidates[0];
    const parts = (candidate && candidate.content && candidate.content.parts) || [];
    const text = parts.filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
    return { data, candidate, text, finish: candidate && candidate.finishReason };
  };

  let out = await read(res);
  if (!out.text) {
    const reason = (out.data && out.data.promptFeedback && out.data.promptFeedback.blockReason) || out.finish;
    throw new Error(reason ? `Gemini n'a pas produit de réponse (${reason}).` : "Réponse vide de Gemini.");
  }
  if (!jsonSchema) return out.text;

  try {
    return parseJsonLoose(out.text);
  } catch {
    // Réponse coupée : une seconde tentative avec moins de réflexion et plus de place.
    if (isGemini3(chosen)) {
      const retry = await send(buildGenerationConfig({ model: chosen, jsonSchema, thinking: "minimal", maxTokens: 32768 }));
      if (retry.ok) {
        out = await read(retry);
        try {
          return parseJsonLoose(out.text);
        } catch {
          /* on signale l'échec plus bas */
        }
      }
    }
    throw new Error("Gemini a renvoyé une réponse tronquée. Réessaie, ou choisis un autre modèle dans Réglages.");
  }
}

/* Transcription d'un enregistrement (iPhone) : Gemini écoute le WAV et rend le texte brut. */
export async function transcribeWav({ apiKey, model, wavBase64, signal }) {
  try {
    const text = await callGemini({
      apiKey,
      model,
      temperature: 0,
      signal,
      system:
        "You are a verbatim transcriber for an English learner. Transcribe exactly what is said, in English, including hesitations, repetitions and grammar mistakes. Never correct, translate or add anything. Output only the transcript, or nothing if there is no intelligible speech.",
      contents: [
        {
          role: "user",
          parts: [{ inlineData: { mimeType: "audio/wav", data: wavBase64 } }, { text: "Transcribe this audio." }],
        },
      ],
    });
    return String(text || "").trim();
  } catch (e) {
    if (/Réponse vide|n'a pas produit/.test(e.message || "")) return "";
    throw e;
  }
}

/* ------------------------------------------------------------------ */
/* Histoire à traduire : le coach lit du français, l'apprenant dit l'anglais */
/* ------------------------------------------------------------------ */

export const STORY_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    chunks: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { fr: { type: "STRING" }, en: { type: "STRING" } },
        required: ["fr", "en"],
      },
    },
  },
  required: ["title", "chunks"],
};

export function normalizeStory(raw, maxChunks = 6) {
  const chunks = ((raw && raw.chunks) || [])
    .map((c) => ({ fr: String((c && c.fr) || "").trim(), en: String((c && c.en) || "").trim() }))
    .filter((c) => c.fr && c.en)
    .slice(0, maxChunks);
  return { title: String((raw && raw.title) || "Histoire").trim() || "Histoire", chunks };
}

export async function generateStory({ apiKey, model, level, brief, targets = [], seed = "", signal }) {
  const weak = targets.length ? ` Naturally require these structures somewhere in the story: ${targets.map((t) => `"${t.correctText}"`).join(", ")}.` : "";
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    temperature: 0.9,
    jsonSchema: STORY_SCHEMA,
    system:
      "You write short French stories that a French-speaking adult will translate aloud into English, one chunk at a time. " +
      "Return a title (in French) and exactly 6 chunks. Each chunk has 'fr' (one or two natural spoken French sentences, 12 to 25 words) and 'en' (the natural English a native speaker would say, not word-for-word). " +
      "The story must have a clear small plot with a beginning, a problem and an ending, and each chunk must continue the previous one. " +
      `Learner CEFR level: ${level}. Aim at the level just above it, with everyday and workplace vocabulary and common French-to-English traps (depends on, since/for, make/do, prepositions, false friends).` +
      weak +
      ` Setting: ${brief}. Characters: ordinary people (a car dealership data manager, colleagues, family). Vary the story each time.${seed ? ` Variation seed: ${seed}.` : ""}`,
    contents: [{ role: "user", parts: [{ text: "Write the story." }] }],
  });
  const story = normalizeStory(raw);
  if (story.chunks.length < 3) throw new Error("L'histoire générée est incomplète. Réessaie.");
  return story;
}

/* Atelier sur mesure : phrases françaises qui obligent à employer ce qui manque. */
export async function generateDrills({ apiKey, model, level, focus = [], words = [], signal }) {
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    temperature: 0.8,
    jsonSchema: STORY_SCHEMA,
    system:
      "You design spoken translation drills for a French-speaking professional who must improve specific weaknesses. " +
      "Return a French title and exactly 6 chunks. Each chunk: 'fr' is one natural spoken French sentence of 12 to 28 words from his work life; 'en' is the natural English a fluent speaker would say. " +
      "Every English target must force the structures and words below; increase difficulty from chunk 1 to chunk 6. " +
      `Learner level: ${level}, aim one step higher. Weaknesses to train: ${focus.join(" | ") || "linking ideas, developing answers"}.` +
      (words.length ? ` Words he lacked and must reuse: ${words.join(", ")}.` : ""),
    contents: [{ role: "user", parts: [{ text: "Write the drills." }] }],
  });
  const st = normalizeStory(raw);
  if (st.chunks.length < 3) throw new Error("L'atelier généré est incomplet. Réessaie.");
  return st;
}

export const LISTENING_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    text: { type: "STRING" },
    questions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { q: { type: "STRING" }, options: { type: "ARRAY", items: { type: "STRING" } }, answer: { type: "INTEGER" }, whyFr: { type: "STRING" } },
        required: ["q", "options", "answer", "whyFr"],
      },
    },
    glossary: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { word: { type: "STRING" }, meaningFr: { type: "STRING" }, exampleEn: { type: "STRING" } },
        required: ["word", "meaningFr", "exampleEn"],
      },
    },
  },
  required: ["title", "text", "questions", "glossary"],
};

export function normalizeListening(raw) {
  const questions = ((raw && raw.questions) || [])
    .filter((q) => q && q.q && Array.isArray(q.options) && q.options.length >= 3 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)
    .slice(0, 4)
    .map((q) => ({ q: String(q.q), options: q.options.map(String).slice(0, 4), answer: q.answer, whyFr: String(q.whyFr || "") }))
    .filter((q) => q.answer < q.options.length);
  const glossary = ((raw && raw.glossary) || []).filter((g) => g && g.word && g.meaningFr).slice(0, 6);
  return { title: String((raw && raw.title) || "Écoute").trim(), text: String((raw && raw.text) || "").trim(), questions, glossary };
}

/* Écoute du jour : un texte parlé à son niveau, sur ses sujets, avec questions et mots clés. */
export async function generateListening({ apiKey, model, level, interests = [], goals = [], seed = "", signal }) {
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    temperature: 0.9,
    jsonSchema: LISTENING_SCHEMA,
    system:
      "You write short listening texts for a French-speaking adult learning English. " +
      `Write a natural spoken English text of 140 to 190 words (a short podcast extract, a voicemail, a colleague explaining something, or a short story) at CEFR ${level}, with a few structures one step above. ` +
      `Topic drawn from his interests: ${interests.join(", ") || "work, data, cars, management"}; useful for: ${goals.join(", ") || "work meetings"}. ` +
      "Then write exactly 4 comprehension questions in English with 4 options each (answer = index of the correct option; distractors must be plausible and mention details from the text), with whyFr explaining the answer in French. " +
      "Finally a glossary of 5 useful words or expressions from the text with meaningFr and exampleEn. Title in French." +
      (seed ? ` Variation seed: ${seed}.` : ""),
    contents: [{ role: "user", parts: [{ text: "Write the listening exercise." }] }],
  });
  const out = normalizeListening(raw);
  if (out.text.split(/\s+/).length < 60 || out.questions.length < 3) throw new Error("L'exercice d'écoute généré est incomplet. Réessaie.");
  return out;
}

/* Corrections rapides entre deux tours de fluidité (corriger avant de répéter, pour ne pas ancrer l'erreur). */
export const FEEDBACK_SCHEMA = {
  type: "OBJECT",
  properties: {
    corrections: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { said: { type: "STRING" }, better: { type: "STRING" }, whyFr: { type: "STRING" } },
        required: ["said", "better", "whyFr"],
      },
    },
    tipFr: { type: "STRING" },
  },
  required: ["corrections", "tipFr"],
};

export async function quickFeedback({ apiKey, model, topic, transcript, level, signal }) {
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    thinking: "minimal",
    jsonSchema: FEEDBACK_SCHEMA,
    system:
      "A French-speaking professional learning English just gave a timed spoken monologue (speech-recognition transcript, so ignore punctuation and capitalisation). " +
      `His level is about ${level}. Pick the three most useful corrections he can apply in his next attempt on the same topic: real errors first, then clumsy or French-like structures. ` +
      "said: his exact words (at most 20 words); better: the natural corrected version; whyFr: one short French explanation. " +
      "tipFr: one French sentence on how to structure the next attempt better. Never invent words he did not say.",
    contents: [{ role: "user", parts: [{ text: `Topic: ${topic}\nTranscript: ${transcript}` }] }],
  });
  return {
    corrections: ((raw && raw.corrections) || []).filter((c) => c && c.said && c.better).slice(0, 3),
    tipFr: String((raw && raw.tipFr) || ""),
  };
}

/* Prononciation : Gemini écoute l'enregistrement et le compare à la phrase visée. Résultat indicatif. */
export const PRON_SCHEMA = {
  type: "OBJECT",
  properties: {
    score: { type: "INTEGER" },
    transcript: { type: "STRING" },
    verdictFr: { type: "STRING" },
    prosodyFr: { type: "STRING" },
    words: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { word: { type: "STRING" }, issueFr: { type: "STRING" }, tipFr: { type: "STRING" } },
        required: ["word", "issueFr", "tipFr"],
      },
    },
  },
  required: ["score", "transcript", "verdictFr", "prosodyFr", "words"],
};

export async function analyzePronunciation({ apiKey, model, wavBase64, target, signal }) {
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    thinking: "low",
    jsonSchema: PRON_SCHEMA,
    system:
      "You are an English pronunciation coach for a French native speaker. Listen carefully to the recording, in which he tries to say the target sentence. " +
      "score: intelligibility and accuracy from 0 to 100 (90+ near-native, 75 clearly understandable with a French accent, 60 effort needed, below 50 often unintelligible). Judge only what you actually hear. " +
      "transcript: what he actually said. verdictFr: one French sentence. prosodyFr: one French sentence on word stress, rhythm and intonation. " +
      "words: up to 4 words he mispronounced, with issueFr (what was wrong, e.g. th prononcé s, h muet, voyelle trop courte, accent tonique mal placé) and tipFr (how to fix it, concretely, in French). Empty list if pronunciation is good. Never comment on his accent if he is understandable.",
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { mimeType: "audio/wav", data: wavBase64 } }, { text: `Target sentence: ${target}` }],
      },
    ],
  });
  const score = Math.max(0, Math.min(100, Math.round(Number(raw && raw.score) || 0)));
  return {
    score,
    transcript: String((raw && raw.transcript) || ""),
    verdictFr: String((raw && raw.verdictFr) || ""),
    prosodyFr: String((raw && raw.prosodyFr) || ""),
    words: ((raw && raw.words) || []).filter((w) => w && w.word).slice(0, 4),
  };
}

/* ------------------------------------------------------------------ */
/* Prompts                                                             */
/* ------------------------------------------------------------------ */

export function buildCoachSystem({ persona, correctionMode, theme, module, level, targets, vocab, focus = "", challenge = "" }) {
  const weak = module.targetCategories.map((k) => CATEGORIES[k]).join(", ");
  const targetsSummary = targets.map((t) => `${t.ruleKey} (target: "${t.correctText}")`).join(" ; ");
  const vocabSummary = vocab.map((v) => `"${v.word}"`).join(", ");
  const correctionRule =
    correctionMode === "immediate"
      ? "If the user makes a major grammatical or French-transfer error, briefly recast the natural phrasing in one short clause before moving the conversation forward."
      : "Never interrupt, never teach, and never correct grammar explicitly during the dialogue; keep the conversation flowing naturally.";

  return [
    persona.prompt,
    "Speak only English. Avoid sounding like a questionnaire: react genuinely to what the user just said before asking your next open question.",
    "Length: two or three natural sentences maximum per turn, ending with one engaging question. No lists, no markdown, no emoji.",
    "The user is a French native speaker working on spoken English. If an answer is very short, ask him to develop it with an example.",
    correctionRule,
    `Scenario context: ${theme.brief}.`,
    `Pedagogical session objective: ${module.objectivePrompt}`,
    `Current CEFR estimate: ${level}. Increase nuance and complexity when the user answers fluently.`,
    challenge ? `DIFFICULTY: work in his zone of progress, at ${challenge}. Use your own vocabulary and sentence structures at ${challenge} (one step above his measured level), ask questions that require explaining, comparing and justifying at that level, and do not simplify unless he is clearly lost.` : "",
    `Recurring weak areas to probe indirectly: ${weak}.`,
    focus ? `COACHING FOCUS from his weakness profile (never mention it, just steer the conversation): ${focus}` : "",
    targetsSummary
      ? `CRITICAL VERIFICATION: steer the conversation naturally so the user has to produce structures matching: ${targetsSummary}. Never mention them explicitly.`
      : "",
    vocabSummary
      ? `VOCABULARY ACTIVATION: create opportunities where the user can naturally reuse: ${vocabSummary}. Never ask him to use the words explicitly.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildAnalysisSystem({ module, level, targets, vocab, placement = false, translation = false }) {
  const targetsBlock = targets.length
    ? "GRAMMAR TARGETS TO VERIFY IN THIS TRANSCRIPT:\n" +
      targets
        .map((t) => `- ID: "${t.id}" | Rule: "${t.ruleKey}" | Avoid: "${t.faultyText || ""}" | Expected pattern: "${t.correctText}"`)
        .join("\n") +
      "\nONLY include an ID in verifiedTargetIds if the speaker actually produced a sentence requiring that structure AND used it accurately."
    : "No grammar targets pending verification (return an empty verifiedTargetIds).";
  const vocabBlock = vocab.length
    ? "VOCABULARY TARGETS TO VERIFY IN THIS TRANSCRIPT:\n" +
      vocab.map((v) => `- ID: "${v.id}" | Expression: "${v.word}" (${v.meaningFr || ""})`).join("\n") +
      "\nONLY include an ID in verifiedVocabIds if the speaker reused that exact word or expression naturally and accurately."
    : "No vocabulary targets pending verification (return an empty verifiedVocabIds).";

  return [
    "You are an expert English spoken diagnostic coach for a French professional.",
    "The learner's speech comes from automatic speech recognition or typing: ignore punctuation, casing and transcription noise, and never report pronunciation or spelling.",
    "Rate four dimensions using strictly ['fragile', 'developing', 'solid', 'mastered'] based on transcript evidence: grammar, vocabulary, fluency, comprehension.",
    translation
      ? "This is a TRANSLATION EXERCISE: each 'Coach' line is a French sentence read aloud, followed by a natural English reference; the learner translated it aloud into English. Judge only the learner's English against the meaning of the French source and the reference. Alternative correct wordings are not errors. Flag French-transfer calques (word-for-word structures, false friends, wrong prepositions) as errors. Set objectiveAchieved to true when most sentences convey the right meaning in acceptable English, and objectiveFeedbackFr to a one-sentence French verdict."
      : placement
      ? "This is the SPOKEN PART of a placement diagnostic made of five short tasks (introduce yourself, tell about yesterday, give an opinion, imagine a situation, solve a client problem). Be calibrated and conservative: do not inflate levels. Use these anchors. A2: short isolated sentences, frequent basic errors, many pauses. B1: connected sentences, main ideas conveyed, errors that rarely block understanding, limited range. B2: steady flow, complex sentences, varied vocabulary, few errors that never block. C1: precise, natural, flexible, hardly any error. When evidence is mixed, choose the lower level. Set objectiveAchieved to true and objectiveFeedbackFr to a one-sentence French summary of the starting point."
      : `Session pedagogical objective: "${module.title}". Success criteria: "${module.criteria}". Assess whether he achieved it (objectiveAchieved) and give a concise one-sentence verdict in French (objectiveFeedbackFr).`,
    "Also rate seven skills with a CEFR level each (A2, A2+, B1, B1+, B2, B2+, C1) in the skills object: construction (sentences built without visible searching, automatic structures such as I want to, I think that, It depends on), grammar, vocabulary (range and precision), idiomatic (natural expressions and collocations), fluency (flow, hesitations, repairs), argumentation (opinion, nuance, examples), comprehension (relevance of answers to what the coach said). Judge only from the transcript, never pronunciation.",
    "Report at most 5 real language errors, most damaging first. Assign a canonical snake_case ruleKey to group recurring mistakes (for example depend_of_instead_of_on, want_that_instead_of_want_to).",
    "For each error provide drillCueFr (a French sentence he must translate aloud), drillTargetEn (the natural English target) and reformulationChallenge (a short French instruction asking him to rephrase the idea in a more natural or professional register).",
    "Extract up to 3 useful words or idiomatic expressions into newWords with word, meaningFr, exampleEn, drillCueFr, context and domain.",
    "STRUCTURE (separate from grammar errors): judge how he builds and organises what he says. Choose in structure.keys only the problems clearly present in this transcript, at most 3, from: short_sentences (short isolated sentences, almost no subordinate clauses), missing_connectors (ideas not linked by because, although, however, so...), no_development (claims without a reason or an example), word_order, missing_subject_verb, french_structure (literal French construction), run_on (endless sentences with no structure), tense_inconsistency, question_form, repetition (same words and frames again and again), vague_wording (thing, good, do, make instead of precise words). Return an empty list if his structure is good. verdictFr: one or two French sentences describing how he structures his speech and the single most useful change. For each chosen key give one example: said (his exact words, at most 25 words) and better (the same idea, naturally structured at B2).",
    "LEXICAL GAPS: list up to 5 moments where he lacked the right word: a French word, a circumlocution, a vague or wrong word, an approximation, or an unfinished idea. said: what he said; better: the precise English word or expression he needed; meaningFr; exampleEn: a short sentence using it in his own context; cueFr: the French translation of exampleEn. Do not repeat items already reported in errors.",
    "BETTER VERSION: take his longest or most important answer. said: his words (shorten to at most 60 words if needed). better: how a fluent B2+ professional would say the same ideas, keeping his content, in two to four natural spoken sentences. whyFr: one French sentence explaining what changed (structure, linking, words).",
    "STRENGTHS: up to three short French sentences naming what he did well in this transcript, each backed by a concrete quote (for example: Bonne amorce d'opinion : « I think that we should... »). Be honest: if little went well, give one modest strength.",
    "PRIORITIES: exactly three priorities for his next sessions, most impactful first, each with titleFr (short), whyFr (evidence from this transcript) and howFr (one concrete action or an English sentence frame to use next time).",
    "Write all French fields in clear, direct French.",
    `Conservative baseline CEFR level: ${level}.`,
    targetsBlock,
    vocabBlock,
  ].join("\n");
}

export function buildDialogueScript(utterances, aiTurns) {
  return utterances
    .map((u, idx) => {
      const coachLine = aiTurns[idx] ? `Coach: ${aiTurns[idx]}\n` : "";
      return `Turn ${idx + 1}:\n${coachLine}Learner: ${u.transcript}`;
    })
    .join("\n\n");
}

/* ------------------------------------------------------------------ */
/* Cours interactifs adaptatifs : génération sur mesure et évaluation  */
/* ------------------------------------------------------------------ */

export const ADAPTIVE_WORKSHOP_SCHEMA = {
  type: "OBJECT",
  properties: {
    coachIntroFr: { type: "STRING" },
    nuanceFr: { type: "STRING" },
    prompts: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          situationFr: { type: "STRING" },
          cueFr: { type: "STRING" },
          targetEn: { type: "STRING" },
          acceptedEn: { type: "ARRAY", items: { type: "STRING" } },
          focusNoteFr: { type: "STRING" },
        },
        required: ["situationFr", "cueFr", "targetEn", "acceptedEn", "focusNoteFr"],
      },
    },
    roleplay: {
      type: "OBJECT",
      properties: {
        contextFr: { type: "STRING" },
        coachQuestionEn: { type: "STRING" },
        hintFr: { type: "STRING" },
        sampleAnswerEn: { type: "STRING" },
      },
      required: ["contextFr", "coachQuestionEn", "hintFr", "sampleAnswerEn"],
    },
  },
  required: ["coachIntroFr", "nuanceFr", "prompts", "roleplay"],
};

export function normalizeAdaptiveWorkshop(raw, targetLevel = "B1") {
  const prompts = ((raw && raw.prompts) || [])
    .filter((p) => p && p.cueFr && p.targetEn)
    .slice(0, 3)
    .map((p, idx) => ({
      id: `aw_${idx}`,
      situationFr: String(p.situationFr || "Situation professionnelle").trim(),
      cueFr: String(p.cueFr).trim(),
      targetEn: String(p.targetEn).trim(),
      acceptedEn: Array.isArray(p.acceptedEn) ? p.acceptedEn.map(String).filter(Boolean).slice(0, 4) : [String(p.targetEn).trim()],
      focusNoteFr: String(p.focusNoteFr || "").trim(),
    }));
  const rp = (raw && raw.roleplay) || {};
  const roleplay =
    rp && rp.coachQuestionEn && rp.sampleAnswerEn
      ? {
          contextFr: String(rp.contextFr || "Réunion d'équipe").trim(),
          coachQuestionEn: String(rp.coachQuestionEn).trim(),
          hintFr: String(rp.hintFr || "").trim(),
          sampleAnswerEn: String(rp.sampleAnswerEn).trim(),
        }
      : null;
  if (prompts.length < 2 || !roleplay) return null;
  return {
    source: "gemini",
    targetLevel,
    coachIntroFr: String((raw && raw.coachIntroFr) || "").trim(),
    nuanceFr: String((raw && raw.nuanceFr) || "").trim(),
    prompts,
    roleplay,
  };
}

export async function generateAdaptiveWorkshop({
  apiKey,
  model,
  lesson,
  measuredLevel,
  targetLevel,
  weakSummary = "",
  interests = [],
  signal,
}) {
  const patternsTxt = (lesson.patterns || [])
    .map((p) => `Avoid "${p.wrong}" -> Say "${p.right}" (${p.noteFr})`)
    .join(" | ");
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    thinking: "low",
    jsonSchema: ADAPTIVE_WORKSHOP_SCHEMA,
    system:
      "You are a senior English coach designing an interactive, level-adapted micro-course for a French-speaking professional. " +
      `His measured CEFR level in this domain is ${measuredLevel}; calibrate all sentences, vocabulary density and subordinate clauses strictly at CEFR ${targetLevel} (one step into his zone of progress). ` +
      `Lesson topic: "${lesson.title}". Core French-transfer rule: ${lesson.introFr} Patterns: ${patternsTxt}. ` +
      `Professional context / interests: ${interests.join(", ") || "data, management, project delivery, meetings"}. ` +
      (weakSummary ? `Recurring weaknesses from his diagnostic and sessions to weave in naturally: ${weakSummary}. ` : "") +
      "Return: " +
      "1) coachIntroFr: one concise French sentence explaining how this rule is applied at level " + targetLevel + ". " +
      "2) nuanceFr: one concrete French tip distinguishing intermediate vs more natural " + targetLevel + " usage. " +
      "3) prompts: exact 3 progressive spoken production tasks. Each has situationFr (short French workplace context, 5-10 words), cueFr (natural French sentence he must express in English, calibrated at " + targetLevel + "), targetEn (idiomatic English target forcing the lesson structure), acceptedEn (2-3 other valid natural phrasings), focusNoteFr (short French reminder). " +
      "4) roleplay: a realistic 1-turn spoken workplace exchange where a colleague asks coachQuestionEn (in English, at " + targetLevel + ") so that he MUST use the lesson structure in his spontaneous answer; include contextFr, hintFr (short French cue of the structure to place, without giving the full sentence) and sampleAnswerEn. No emoji.",
    contents: [{ role: "user", parts: [{ text: "Build the level-adapted workshop." }] }],
  });
  const norm = normalizeAdaptiveWorkshop(raw, targetLevel);
  if (!norm) throw new Error("L'atelier adaptatif généré est incomplet.");
  return norm;
}

export const TURN_EVAL_SCHEMA = {
  type: "OBJECT",
  properties: {
    passed: { type: "BOOLEAN" },
    score: { type: "INTEGER" },
    betterEn: { type: "STRING" },
    feedbackFr: { type: "STRING" },
    newGapWord: {
      type: "OBJECT",
      properties: {
        word: { type: "STRING" },
        meaningFr: { type: "STRING" },
        exampleEn: { type: "STRING" },
      },
    },
  },
  required: ["passed", "score", "betterEn", "feedbackFr"],
};

export function normalizeTurnEval(raw, fallbackTarget = "") {
  if (!raw || typeof raw !== "object") return null;
  const score = Math.max(0, Math.min(100, Math.round(Number(raw.score) || 0)));
  const betterEn = String(raw.betterEn || fallbackTarget || "").trim();
  const feedbackFr = String(raw.feedbackFr || "").trim();
  if (!betterEn || !feedbackFr) return null;
  const g = raw.newGapWord;
  const gap =
    g && typeof g === "object" && typeof g.word === "string" && g.word.trim() && typeof g.meaningFr === "string" && g.meaningFr.trim()
      ? { word: g.word.trim(), meaningFr: g.meaningFr.trim(), exampleEn: String(g.exampleEn || betterEn).trim() }
      : null;
  return {
    passed: typeof raw.passed === "boolean" ? raw.passed : score >= 75,
    score,
    betterEn,
    feedbackFr,
    newGapWord: gap,
  };
}

export async function evaluateLessonTurn({
  apiKey,
  model,
  lessonTitle,
  lessonRuleFr,
  targetLevel,
  mode = "production",
  promptText,
  referenceEn,
  learnerEn,
  signal,
}) {
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    thinking: "minimal",
    jsonSchema: TURN_EVAL_SCHEMA,
    system:
      "You evaluate a single spoken/written English answer from a French professional inside a focused lesson. " +
      "Ignore speech-recognition casing/punctuation noise. Accept any natural English phrasing that conveys the right meaning AND respects the target grammatical/lexical structure. " +
      `Lesson: "${lessonTitle}" (${lessonRuleFr}). Expected CEFR quality: ${targetLevel}. ` +
      (mode === "roleplay"
        ? "Mode: SPONTANEOUS REPLY to a colleague's question. Check that his answer directly answers the question AND uses the lesson structure naturally without French calques."
        : "Mode: GUIDED PRODUCTION from a French cue. Check that the meaning matches the French cue AND the target structure is accurate.") +
      " score: 0-100 (85-100 natural and accurate; 75-84 minor slip unrelated to the core rule; <75 core lesson structure missed or French calque). passed: true when score >= 75. " +
      "betterEn: his own answer polished into natural " + targetLevel + " English (keep his valid wording when possible). " +
      "feedbackFr: 1 or 2 concise, encouraging, concrete French sentences explaining what worked or what to fix. " +
      "newGapWord: optional single English word/expression he clearly lacked or calqued from French.",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Prompt: ${promptText}\nReference target: ${referenceEn}\nLearner said: ${learnerEn}`,
          },
        ],
      },
    ],
  });
  const out = normalizeTurnEval(raw, referenceEn);
  if (!out) throw new Error("Évaluation indisponible.");
  return out;
}

/* ------------------------------------------------------------------ */
/* Conversation interactive : réplique + micro-recast en direct,       */
/* coup de pouce « Aide-moi à répondre » et génération de sujets.      */
/* ------------------------------------------------------------------ */

export const INTERACTIVE_TURN_SCHEMA = {
  type: "OBJECT",
  properties: {
    replyEn: { type: "STRING" },
    recastEn: { type: "STRING" },
    recastNoteFr: { type: "STRING" },
    followUpIdeasEn: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["replyEn", "followUpIdeasEn"],
};

export function normalizeInteractiveTurn(raw) {
  if (!raw || typeof raw !== "object") return null;
  const replyEn = String(raw.replyEn || "").trim();
  if (!replyEn) return null;
  const recastEn = String(raw.recastEn || "").trim();
  const recastNoteFr = String(raw.recastNoteFr || "").trim();
  const followUpIdeasEn = Array.isArray(raw.followUpIdeasEn)
    ? raw.followUpIdeasEn.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 3)
    : [];
  return {
    replyEn,
    recastEn: recastEn || null,
    recastNoteFr: recastNoteFr || null,
    followUpIdeasEn,
  };
}

export async function nextConversationTurn({
  apiKey,
  model,
  coachSystem,
  history,
  targetLevel = "B1+",
  signal,
}) {
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    thinking: "minimal",
    jsonSchema: INTERACTIVE_TURN_SCHEMA,
    system:
      coachSystem +
      "\n\nOUTPUT FORMAT (JSON):\n" +
      "- replyEn: your natural spoken reply in English (react genuinely in 1-2 sentences to what he just said, share a short angle of your own, and end with ONE open question calibrated at " +
      targetLevel +
      "). No markdown, no bullet points, no emoji.\n" +
      "- recastEn: ONLY if his last message had a clear grammatical mistake, French calque or awkward phrasing, write how a native speaker would naturally say his last sentence at " +
      targetLevel +
      ". Leave empty string \"\" if his last sentence was already good or if this is the opening turn.\n" +
      "- recastNoteFr: if recastEn is non-empty, 1 very short French tip (max 12 words) explaining the tweak; otherwise \"\".\n" +
      "- followUpIdeasEn: 2 short natural sentence starters in English (5 to 9 words each, ending with ...) calibrated at " +
      targetLevel +
      " that he could use if he gets stuck answering your question.",
    contents: history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
  });
  const norm = normalizeInteractiveTurn(raw);
  if (!norm) throw new Error("Réponse du coach indisponible.");
  return norm;
}

export const HELP_SAY_SCHEMA = {
  type: "OBJECT",
  properties: {
    englishOptions: { type: "ARRAY", items: { type: "STRING" } },
    tipFr: { type: "STRING" },
  },
  required: ["englishOptions", "tipFr"],
};

export async function helpMeSayInEnglish({
  apiKey,
  model,
  coachQuestionEn,
  frenchOrIdea,
  targetLevel = "B1+",
  signal,
}) {
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    thinking: "minimal",
    jsonSchema: HELP_SAY_SCHEMA,
    system:
      "A French speaker is in the middle of a live English conversation and needs a quick, natural way to express an idea (or answer the partner's question) at CEFR " +
      targetLevel +
      ". Return englishOptions: 2 natural spoken English sentences he can say right now (first = direct & clear, second = slightly richer), and tipFr: one short French tip on the key word or structure.",
    contents: [
      {
        role: "user",
        parts: [
          {
            text:
              `Partner just asked: "${coachQuestionEn}"\n` +
              (frenchOrIdea && frenchOrIdea.trim()
                ? `What the learner wants to say (FR or rough EN): "${frenchOrIdea.trim()}"`
                : "Give him 2 natural ways to answer this question."),
          },
        ],
      },
    ],
  });
  const opts = Array.isArray(raw && raw.englishOptions)
    ? raw.englishOptions.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 2)
    : [];
  if (!opts.length) throw new Error("Aide indisponible.");
  return {
    englishOptions: opts,
    tipFr: String((raw && raw.tipFr) || "").trim(),
  };
}

export const GENERATED_TOPICS_SCHEMA = {
  type: "OBJECT",
  properties: {
    topics: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          titleFr: { type: "STRING" },
          subtitleFr: { type: "STRING" },
          briefEn: { type: "STRING" },
          starterEn: { type: "STRING" },
          vocab: { type: "ARRAY", items: { type: "STRING" } },
          structures: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["titleFr", "subtitleFr", "briefEn", "starterEn", "vocab", "structures"],
      },
    },
  },
  required: ["topics"],
};

export function normalizeGeneratedTopics(raw, band = "intermediate") {
  const list = Array.isArray(raw && raw.topics) ? raw.topics : [];
  return list
    .filter((t) => t && t.titleFr && t.starterEn)
    .slice(0, 4)
    .map((t, idx) => ({
      id: `gen_${Date.now()}_${idx}`,
      band,
      category: "generated",
      recommended: true,
      generated: true,
      title: String(t.titleFr).trim(),
      subtitleFr: String(t.subtitleFr || "").trim(),
      briefEn: String(t.briefEn || t.titleFr).trim(),
      starterEn: String(t.starterEn).trim(),
      vocab: Array.isArray(t.vocab) ? t.vocab.map(String).filter(Boolean).slice(0, 4) : [],
      structures: Array.isArray(t.structures) ? t.structures.map(String).filter(Boolean).slice(0, 2) : [],
    }));
}

export async function generateTopicsForLearner({
  apiKey,
  model,
  measuredLevel = "B1",
  targetLevel = "B1+",
  band = "intermediate",
  interests = [],
  goals = [],
  weakSummary = "",
  signal,
}) {
  const raw = await callGemini({
    apiKey,
    model,
    signal,
    thinking: "low",
    jsonSchema: GENERATED_TOPICS_SCHEMA,
    system:
      "Generate 4 fresh, genuinely engaging English conversation topics tailored to a French-speaking adult. " +
      `His measured CEFR level is ${measuredLevel}, target zone is ${targetLevel} (${band}). ` +
      (band === "foundation"
        ? "Topics MUST be concrete, everyday, practical and accessible (A2/A2+), with simple clear starter questions."
        : band === "intermediate"
          ? "Topics MUST invite storytelling, personal experience, comparisons and practical opinions (B1/B1+)."
          : "Topics MUST invite nuanced debate, strategic trade-offs, leadership or societal reflection (B2/C1).") +
      ` His interests: ${interests.join(", ") || "data, management, cars, tech, family, travel"}. Goals: ${goals.join(", ") || "speaking naturally at work and in daily life"}. ` +
      (weakSummary ? `Subtly pick topics that give him chances to practice: ${weakSummary}. ` : "") +
      "For each topic return titleFr (short catchy French title), subtitleFr (1 concise French line), briefEn (scenario for the coach), starterEn (first spoken question in English at " +
      targetLevel +
      "), vocab (4 useful expressions at " +
      targetLevel +
      ") and structures (2 natural sentence starters ending with ...). No emoji.",
    contents: [{ role: "user", parts: [{ text: `Generate 4 topics (seed ${Date.now() % 10000}).` }] }],
  });
  const out = normalizeGeneratedTopics(raw, band);
  if (!out.length) throw new Error("Impossible de générer des sujets.");
  return out;
}
