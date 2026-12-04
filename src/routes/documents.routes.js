import { randomBytes } from "node:crypto";
import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyUser } from "../middleware/auth.js";
import { h, HttpError, esc, oid, paginate } from "../utils/helpers.js";

const r = Router();
r.use(verifyToken, verifyUser);

r.get("/", h(async (req, res) => {
  const c = await col("documents");
  const { page, limit, skip } = paginate(req.query);
  const f = { userEmail: req.user.email };
  if (["simplify", "explain", "image"].includes(req.query.type)) f.type = req.query.type;
  if (req.query.search) {
    const rx = new RegExp(esc(String(req.query.search).slice(0, 60)), "i");
    f.$or = [{ title: rx }, { simplified: rx }, { summary: rx }, { imageDescription: rx }];
  }
  const [items, total] = await Promise.all([
    c.find(f, { projection: { original: 0 } }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    c.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

r.get("/summary", h(async (req, res) => {
  const c = await col("documents");
  const mine = { userEmail: req.user.email };
  const [byType, recent] = await Promise.all([
    c.aggregate([{ $match: mine }, { $group: { _id: "$type", n: { $sum: 1 } } }]).toArray(),
    c.find(mine, { projection: { original: 0 } }).sort({ createdAt: -1 }).limit(4).toArray(),
  ]);
  const counts = { simplify: 0, explain: 0, image: 0 };
  byType.forEach((x) => (counts[x._id] = x.n));
  res.json({ counts, total: counts.simplify + counts.explain + counts.image, recent });
}));

r.get("/:id", h(async (req, res) => {
  const doc = await (await col("documents")).findOne({ _id: oid(req.params.id), userEmail: req.user.email });
  if (!doc) throw new HttpError(404, "Item not found.");
  res.json(doc);
}));

r.patch("/:id/steps", h(async (req, res) => {
  const i = Number(req.body.index);
  if (!Number.isInteger(i) || i < 0 || i > 49) throw new HttpError(400, "Invalid step.");
  const r2 = await (await col("documents")).updateOne(
    { _id: oid(req.params.id), userEmail: req.user.email },
    { $set: { [`steps.${i}.done`]: !!req.body.done } }
  );
  if (!r2.matchedCount) throw new HttpError(404, "Item not found.");
  res.json({ ok: true });
}));

r.patch("/:id/share", h(async (req, res) => {
  const c = await col("documents");
  const filter = { _id: oid(req.params.id), userEmail: req.user.email };
  const doc = await c.findOne(filter);
  if (!doc) throw new HttpError(404, "Item not found.");
  const isPublic = !!req.body.isPublic;
  const shareId = doc.shareId || randomBytes(6).toString("base64url");
  await c.updateOne(filter, { $set: { isPublic, shareId } });
  res.json({ isPublic, shareId });
}));

r.delete("/:id", h(async (req, res) => {
  const out = await (await col("documents")).deleteOne({ _id: oid(req.params.id), userEmail: req.user.email });
  if (!out.deletedCount) throw new HttpError(404, "Item not found.");
  res.json({ ok: true });
}));

export default r;
