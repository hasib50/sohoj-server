import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyAdmin } from "../middleware/auth.js";
import { h, HttpError, esc, oid, paginate } from "../utils/helpers.js";

const r = Router();
r.use(verifyToken, verifyAdmin);

r.get("/stats", h(async (_req, res) => {
  const [users, docs, guides, fb] = await Promise.all([
    col("users"), col("documents"), col("guides"), col("feedback"),
  ]);
  const [totalUsers, admins, totalDocs, totalGuides, helpful, notHelpful, byType] = await Promise.all([
    users.countDocuments(), users.countDocuments({ role: "admin" }), docs.countDocuments(), guides.countDocuments(),
    fb.countDocuments({ rating: "helpful" }), fb.countDocuments({ rating: "not-helpful" }),
    docs.aggregate([{ $group: { _id: "$type", n: { $sum: 1 } } }]).toArray(),
  ]);
  const types = { simplify: 0, explain: 0, image: 0 };
  byType.forEach((x) => (types[x._id] = x.n));
  res.json({ totalUsers, admins, totalDocs, totalGuides, helpful, notHelpful, types });
}));

r.get("/users", h(async (req, res) => {
  const c = await col("users");
  const { page, limit, skip } = paginate(req.query, 10);
  const f = {};
  if (req.query.search) {
    const rx = new RegExp(esc(String(req.query.search).slice(0, 60)), "i");
    f.$or = [{ name: rx }, { email: rx }];
  }
  const [items, total] = await Promise.all([
    c.find(f, { projection: { name: 1, email: 1, role: 1, image: 1, createdAt: 1 } }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    c.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

r.patch("/users/:id/role", h(async (req, res) => {
  const role = req.body.role;
  if (!["user", "admin"].includes(role)) throw new HttpError(400, "Invalid role.");
  if (req.params.id === req.user.id) throw new HttpError(400, "You cannot change your own role.");
  const out = await (await col("users")).updateOne({ _id: oid(req.params.id) }, { $set: { role } });
  if (!out.matchedCount) throw new HttpError(404, "User not found.");
  res.json({ ok: true });
}));

r.get("/feedback", h(async (req, res) => {
  const c = await col("feedback");
  const { page, limit, skip } = paginate(req.query, 10);
  const f = ["helpful", "not-helpful"].includes(req.query.rating) ? { rating: req.query.rating } : {};
  const [items, total] = await Promise.all([
    c.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(), c.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

export default r;
