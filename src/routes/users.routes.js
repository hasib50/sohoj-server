import { Router } from "express";
import { col } from "../config/db.js";
import { verifyToken, verifyUser } from "../middleware/auth.js";
import { h, HttpError, str } from "../utils/helpers.js";

const r = Router();
r.use(verifyToken, verifyUser);

const pick = (u) => ({
  id: String(u._id), name: u.name, email: u.email, image: u.image || "", role: u.role || "user",
  phone: u.phone || "", bio: u.bio || "", a11y: u.a11y || null, createdAt: u.createdAt,
});

r.get("/me", h(async (req, res) => {
  const u = await (await col("users")).findOne({ email: req.user.email });
  res.json(pick(u));
}));

r.patch("/me", h(async (req, res) => {
  const b = req.body || {};
  const set = { updatedAt: new Date() };
  if (b.name !== undefined) {
    set.name = str(b.name, 80);
    if (set.name.length < 2) throw new HttpError(400, "Name must be at least 2 characters.");
  }
  if (b.phone !== undefined) set.phone = str(b.phone, 20);
  if (b.bio !== undefined) set.bio = str(b.bio, 300);
  if (b.image !== undefined) {
    const img = str(b.image, 500);
    if (img && !/^https?:\/\//i.test(img)) throw new HttpError(400, "Image must be a link starting with http or https.");
    set.image = img;
  }
  if (b.a11y && typeof b.a11y === "object") {
    const a = b.a11y;
    set.a11y = {
      textSize: Math.min(150, Math.max(90, Number(a.textSize) || 100)),
      lineSpacing: ["normal", "relaxed", "loose"].includes(a.lineSpacing) ? a.lineSpacing : "normal",
      letterSpacing: ["normal", "wide"].includes(a.letterSpacing) ? a.letterSpacing : "normal",
      highContrast: !!a.highContrast, reduceMotion: !!a.reduceMotion,
      speechRate: Math.min(1.5, Math.max(0.5, Number(a.speechRate) || 0.9)),
    };
  }
  const users = await col("users");
  await users.updateOne({ email: req.user.email }, { $set: set });
  res.json(pick(await users.findOne({ email: req.user.email })));
}));

export default r;
