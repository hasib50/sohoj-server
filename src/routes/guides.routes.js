import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyAdmin } from "../middleware/auth.js";
import { h, HttpError, esc, oid, paginate, str, strArr } from "../utils/helpers.js";

const r = Router();
export const CATEGORIES = ["Reading", "Money & Bills", "Safety", "Forms & Documents", "Health"];

function body(b) {
  const g = {
    title: str(b.title, 120), titleEn: str(b.titleEn, 120), category: str(b.category, 40),
    summary: str(b.summary, 300), steps: strArr(b.steps, 15, 300),
  };
  if (!g.title || !g.summary || g.steps.length < 2 || !CATEGORIES.includes(g.category))
    throw new HttpError(400, "Please fill title, category, summary and at least 2 steps.");
  return g;
}

r.get("/", h(async (req, res) => {
  const c = await col("guides");
  const { page, limit, skip } = paginate(req.query);
  const f = {};
  if (CATEGORIES.includes(req.query.category)) f.category = req.query.category;
  if (req.query.search) {
    const rx = new RegExp(esc(String(req.query.search).slice(0, 60)), "i");
    f.$or = [{ title: rx }, { titleEn: rx }, { summary: rx }];
  }
  const [items, total] = await Promise.all([
    c.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    c.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

r.get("/categories", (_req, res) => res.json(CATEGORIES));

r.get("/:id", h(async (req, res) => {
  const g = await (await col("guides")).findOne({ _id: oid(req.params.id) });
  if (!g) throw new HttpError(404, "Guide not found.");
  res.json(g);
}));

r.post("/", verifyToken, verifyAdmin, h(async (req, res) => {
  const g = { ...body(req.body), createdBy: req.user.email, createdAt: new Date() };
  const { insertedId } = await (await col("guides")).insertOne(g);
  res.status(201).json({ ...g, _id: insertedId });
}));

r.put("/:id", verifyToken, verifyAdmin, h(async (req, res) => {
  const out = await (await col("guides")).updateOne({ _id: oid(req.params.id) }, { $set: body(req.body) });
  if (!out.matchedCount) throw new HttpError(404, "Guide not found.");
  res.json({ ok: true });
}));

r.delete("/:id", verifyToken, verifyAdmin, h(async (req, res) => {
  const out = await (await col("guides")).deleteOne({ _id: oid(req.params.id) });
  if (!out.deletedCount) throw new HttpError(404, "Guide not found.");
  res.json({ ok: true });
}));

export default r;
