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

function thinkingConfigFor(model) {
  if (/2\.5-pro/i.test(model)) return { thinkingBudget: 512 };
  if (/2\.5-flash/i.test(model)) return { thinkingBudget: 0 };
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function callGemini({ apiKey, model, system, contents, jsonSchema, temperature = 0.75, signal }) {
  const key = (apiKey || "").trim();
  if (!key) throw new Error("Clé API Gemini manquante. Renseigne-la dans Réglages.");
  const chosen = model || MODELS[0];

  const generationConfig = {
    temperature: jsonSchema ? 0.2 : temperature,
    // Les modèles qui réfléchissent consomment des jetons de sortie : marge large pour ne pas tronquer.
    maxOutputTokens: /2\.5-pro/i.test(chosen) || (/gemini-3/i.test(chosen) && !/lite/i.test(chosen)) ? 8192 : jsonSchema ? 6144 : 1024,
  };
  const thinking = thinkingConfigFor(chosen);
  if (thinking) generationConfig.thinkingConfig = thinking;
  if (jsonSchema) {
    generationConfig.responseMimeType = "application/json";
    generationConfig.responseSchema = jsonSchema;
  }
  const body = JSON.stringify({ contents, systemInstruction: { parts: [{ text: system }] }, generationConfig });
  const url = `${API_ROOT}/${encodeURIComponent(chosen)}:generateContent`;

  async function attempt(useQueryKey) {
    return fetch(useQueryKey ? `${url}?key=${encodeURIComponent(key)}` : url, {
      method: "POST",
      headers: useQueryKey
        ? { "Content-Type": "application/json" }
        : { "Content-Type": "application/json", "x-goog-api-key": key },
      body,
      signal,
    });
  }

  let res;
  try {
    try {
      res = await attempt(false);
    } catch (err) {
      if (err && err.name === "AbortError") throw err;
      res = await attempt(true);
    }
    if ([429, 500, 503].includes(res.status)) {
      await sleep(1500);
      res = await attempt(false);
    }
  } catch (err) {
    if (err && err.name === "AbortError") throw new Error("Requête Gemini interrompue.");
    throw new Error("Connexion à Gemini impossible. Vérifie ton réseau.");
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

  const data = await res.json();
  const candidate = data && data.candidates && data.candidates[0];
  const parts = (candidate && candidate.content && candidate.content.parts) || [];
  const text = parts.map((p) => p.text || "").join("").trim();
  if (!text) {
    const reason = (data && data.promptFeedback && data.promptFeedback.blockReason) || (candidate && candidate.finishReason);
    throw new Error(reason ? `Gemini n'a pas produit de réponse (${reason}).` : "Réponse vide de Gemini.");
  }
  if (!jsonSchema) return text;

  const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
    throw new Error("Gemini a renvoyé une réponse tronquée. Réessaie, ou choisis un autre modèle.");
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

/* ------------------------------------------------------------------ */
/* Prompts                                                             */
/* ------------------------------------------------------------------ */

export function buildCoachSystem({ persona, correctionMode, theme, module, level, targets, vocab, focus = "" }) {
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
