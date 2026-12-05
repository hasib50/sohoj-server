import { Router } from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { col } from "../config/db.js";
import { verifyToken, verifyUser } from "../middleware/auth.js";
import { runAI, speak } from "../services/gemini.js";
import { h, HttpError, cleanText, str, strArr } from "../utils/helpers.js";

const r = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    /^image\/(png|jpe?g|webp)$/.test(file.mimetype) ? cb(null, true) : cb(new HttpError(400, "Please upload a PNG, JPG or WEBP image.")),
});
const limitMsg = (message) => ({ standardHeaders: true, legacyHeaders: false, message: { message } });
const aiLimit = rateLimit({ windowMs: 60 * 1000, max: 12, ...limitMsg("Too many requests. Please wait a minute.") });
const guestLimit = rateLimit({ windowMs: 24 * 60 * 60 * 1000, max: 3, ...limitMsg("You have used your 3 free tries for today. Sign in to keep using Sohoj.") });
const speakLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 40, ...limitMsg("Audio limit reached. Please try again later.") });

const glossary = (g) =>
  Array.isArray(g) ? g.map((x) => ({ term: str(x?.term, 60), meaning: str(x?.meaning, 160) })).filter((x) => x.term && x.meaning).slice(0, 6) : [];
const steps = (a) => strArr(a, 12).map((text) => ({ text, done: false }));

async function save(email, data) {
  const c = await col("documents");
  const doc = { userEmail: email, shareId: null, isPublic: false, createdAt: new Date(), ...data };
  const { insertedId } = await c.insertOne(doc);
  return { ...doc, _id: insertedId };
}

// Guest: one-off simplify, not saved
r.post("/try", guestLimit, h(async (req, res) => {
  const text = cleanText(req.body.text, 10, 800);
  const out = await runAI("simplify", { text, level: "easy" });
  res.json({ type: "simplify", title: str(out.title, 120), simplified: str(out.simplified, 6000), summary: str(out.summary, 600), glossary: glossary(out.glossary), steps: [], requiredDocs: [], deadlines: [] });
}));

r.post("/simplify", aiLimit, verifyToken, verifyUser, h(async (req, res) => {
  const text = cleanText(req.body.text, 10, 4000);
  const level = req.body.level === "very-easy" ? "very-easy" : "easy";
  const out = await runAI("simplify", { text, level });
  res.status(201).json(await save(req.user.email, {
    type: "simplify", level, original: text, title: str(out.title, 120) || "Simplified text",
    simplified: str(out.simplified, 8000), summary: str(out.summary, 800), glossary: glossary(out.glossary),
    steps: [], requiredDocs: [], deadlines: [],
  }));
}));

r.post("/explain", aiLimit, verifyToken, verifyUser, h(async (req, res) => {
  const text = cleanText(req.body.text, 10, 4000);
  const out = await runAI("explain", { text });
  res.status(201).json(await save(req.user.email, {
    type: "explain", original: text, title: str(out.title, 120) || "Explained notice",
    simplified: str(out.simplified, 8000), summary: str(out.summary, 800), glossary: [],
    steps: steps(out.steps), requiredDocs: strArr(out.requiredDocs, 12), deadlines: strArr(out.deadlines, 8),
  }));
}));

r.post("/describe", aiLimit, verifyToken, verifyUser, upload.single("image"), h(async (req, res) => {
  if (!req.file) throw new HttpError(400, "Please choose an image first.");
  const out = await runAI("describe", { image: { mime: req.file.mimetype, base64: req.file.buffer.toString("base64") } });
  res.status(201).json(await save(req.user.email, {
    type: "image", original: `[image] ${str(req.file.originalname, 80)}`, title: str(out.title, 120) || "Image description",
    simplified: "", imageDescription: str(out.imageDescription, 4000), visibleText: str(out.visibleText, 4000),
    summary: str(out.summary, 600), glossary: [], steps: [], requiredDocs: [], deadlines: [],
  }));
}));

// Text -> Bangla audio (public, because guests and shared pages also have the Listen button)
r.post("/speak", speakLimit, h(async (req, res) => {
  const text = cleanText(req.body.text, 1, 1200);
  const wav = await speak(text);
  res.set("Content-Type", "audio/wav").send(wav);
}));

export default r;
