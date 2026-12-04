import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyUser } from "../middleware/auth.js";
import { h, HttpError, oid, str } from "../utils/helpers.js";

const r = Router();

r.post("/", verifyToken, verifyUser, h(async (req, res) => {
  const rating = req.body.rating;
  if (!["helpful", "not-helpful"].includes(rating)) throw new HttpError(400, "Invalid rating.");
  const documentId = oid(req.body.documentId);
  const doc = await (await col("documents")).findOne({ _id: documentId, userEmail: req.user.email }, { projection: { title: 1 } });
  if (!doc) throw new HttpError(404, "Item not found.");
  await (await col("feedback")).updateOne(
    { documentId, userEmail: req.user.email },
    { $set: { rating, comment: str(req.body.comment, 300), documentTitle: doc.title, createdAt: new Date() } },
    { upsert: true }
  );
  res.status(201).json({ ok: true });
}));

export default r;
