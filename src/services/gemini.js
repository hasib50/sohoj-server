import { HttpError } from "../utils/helpers.js";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const BASE_RULES = `You are Sohoj, an assistant that makes information easy to understand for people with low literacy,
reading difficulty, low vision, or little experience with digital services.
Write in simple Bangla (Bengali script): short sentences, everyday words, no heavy or formal words.
Never invent facts, dates, amounts or documents that are not in the input. If something is unclear, say so simply.
Reply with ONE valid JSON object only. No markdown, no extra text.`;

const PROMPTS = {
  simplify: (level) => `${BASE_RULES}
Level: ${level === "very-easy" ? "VERY EASY (like explaining to a child; very short sentences)" : "EASY (clear everyday language)"}.
JSON shape: {"title": "short Bangla title", "simplified": "the full text rewritten simply", "summary": "max 3 short sentences", "glossary": [{"term": "hard word from the text", "meaning": "simple meaning"}]} (glossary max 6, can be empty).`,
  explain: () => `${BASE_RULES}
The input is a notice, bill, form or official message. Explain it plainly.
JSON shape: {"title": "short Bangla title", "simplified": "plain explanation of what this is and what it asks", "summary": "max 3 short sentences", "steps": ["what the person should do, in order"], "requiredDocs": ["documents or items needed, only if stated"], "deadlines": ["dates or time limits, only if stated"]}.
If something is not stated in the input, use an empty array. Do not guess.`,
  describe: () => `${BASE_RULES}
The input is an image. Describe it for a person who cannot see it well.
JSON shape: {"title": "short Bangla title", "imageDescription": "clear Bangla description of what the image shows", "visibleText": "any readable text in the image, copied as it is", "summary": "one short Bangla sentence"}.`,
};

const MOCKS = {
  simplify: {
    title: "সহজ করা লেখা (নমুনা)",
    simplified: "ফর্মের সাথে সব দরকারি কাগজ জুড়ে দিন। শেষ তারিখের আগে ফর্ম জমা দিন।",
    summary: "ফর্ম পূরণ করুন, কাগজ জুড়ে দিন, আর সময়মতো জমা দিন।",
    glossary: [{ term: "দাখিল", meaning: "জমা দেওয়া" }],
  },
  explain: {
    title: "নোটিশের ব্যাখ্যা (নমুনা)",
    simplified: "এটি একটি নোটিশ। এতে বলা হয়েছে নির্দিষ্ট তারিখের মধ্যে কাগজ জমা দিতে হবে।",
    summary: "শেষ তারিখের আগে কাগজ জমা দিন।",
    steps: ["নোটিশটি মন দিয়ে পড়ুন", "দরকারি কাগজ জোগাড় করুন", "শেষ তারিখের আগে জমা দিন"],
    requiredDocs: ["পরিচয়ের কাগজ"],
    deadlines: ["নোটিশে লেখা শেষ তারিখ"],
  },
  describe: {
    title: "ছবির বর্ণনা (নমুনা)",
    imageDescription: "এটি একটি নমুনা বর্ণনা। আসল AI চালু করলে ছবির সত্যিকারের বর্ণনা পাবেন।",
    visibleText: "",
    summary: "নমুনা বর্ণনা।",
  },
};

function parseJson(text) {
  const clean = text.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
    const m = clean.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error("bad json");
  }
}

/** kind: simplify | explain | describe. image: { mime, base64 } for describe. */
export async function runAI(kind, { text, level, image } = {}) {
  if (process.env.AI_MOCK === "true") return MOCKS[kind];
  if (!process.env.GEMINI_API_KEY) throw new HttpError(503, "AI is not configured on the server (missing GEMINI_API_KEY).");

  const parts = [];
  if (image) parts.push({ inline_data: { mime_type: image.mime, data: image.base64 } });
  parts.push({ text: text || "Describe this image." });

  // Try the model from .env first. If Google says "model not found", try the next one.
  const models = [...new Set([process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.6-flash"].filter(Boolean))];
  const call = (model) =>
    fetch(`${BASE}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: PROMPTS[kind](level) }] },
        contents: [{ role: "user", parts }],
        // No temperature: the newest Gemini models reject sampling settings.
        generationConfig: { responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(45000),
    });

  let res;
  let model;
  try {
    for (model of models) {
      res = await call(model);
      // One quick retry when Gemini is briefly overloaded
      if ([429, 500, 503].includes(res.status)) {
        await new Promise((r) => setTimeout(r, 1500));
        res = await call(model);
      }
      if (res.status !== 404) break;
      console.error(`[gemini] model ${model} not available, trying the next one`);
    }
  } catch {
    throw new HttpError(504, "The AI took too long to answer. Please try again.");
  }

  if (!res.ok) {
    // Show the real reason in the SERVER terminal so setup problems are easy to find.
    let detail = "";
    try {
      detail = (await res.json())?.error?.message || "";
    } catch {
      /* not JSON */
    }
    console.error(`[gemini] HTTP ${res.status} (model: ${model}) ${detail}`);
    if (res.status === 401 || res.status === 403 || (res.status === 400 && /api key/i.test(detail)))
      throw new HttpError(503, "The AI key was rejected. Check GEMINI_API_KEY on the server.");
    if (res.status === 404) throw new HttpError(503, "No Gemini model is available. Check GEMINI_MODEL on the server.");
    if (res.status === 400) throw new HttpError(502, "The AI could not process this request.");
    throw new HttpError(502, "The AI service is busy right now. Please try again in a minute.");
  }

  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  try {
    return parseJson(raw);
  } catch {
    throw new HttpError(502, "The AI gave an unreadable answer. Please try again.");
  }
}

// ---------- Text to speech ----------
function pcmToWav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Bangla text -> WAV audio (Buffer), using Gemini TTS. */
export async function speak(text) {
  if (process.env.AI_MOCK === "true") throw new HttpError(503, "Audio is not available in mock mode.");
  if (!process.env.GEMINI_API_KEY) throw new HttpError(503, "AI is not configured on the server (missing GEMINI_API_KEY).");

  const models = [...new Set([process.env.GEMINI_TTS_MODEL, "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"].filter(Boolean))];
  const call = (model) =>
    fetch(`${BASE}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `Read this aloud clearly and calmly:\n${text}` }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.GEMINI_TTS_VOICE || "Kore" } } },
        },
      }),
      signal: AbortSignal.timeout(45000),
    });

  let res;
  let model;
  try {
    for (model of models) {
      res = await call(model);
      if ([429, 500, 503].includes(res.status)) {
        await new Promise((r) => setTimeout(r, 1500));
        res = await call(model);
      }
      if (res.status !== 404) break;
      console.error(`[gemini-tts] model ${model} not available, trying the next one`);
    }
  } catch {
    throw new HttpError(504, "The audio took too long. Please try again.");
  }

  if (!res.ok) {
    let detail = "";
    try { detail = (await res.json())?.error?.message || ""; } catch { /* not JSON */ }
    console.error(`[gemini-tts] HTTP ${res.status} (model: ${model}) ${detail}`);
    throw new HttpError(502, "Audio could not be made right now.");
  }

  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  const inline = part?.inlineData || part?.inline_data;
  if (!inline?.data) {
    console.error("[gemini-tts] no audio in the response");
    throw new HttpError(502, "Audio could not be made right now.");
  }
  const rate = Number(/rate=(\d+)/.exec(inline.mimeType || inline.mime_type || "")?.[1]) || 24000;
  return pcmToWav(Buffer.from(inline.data, "base64"), rate);
}
