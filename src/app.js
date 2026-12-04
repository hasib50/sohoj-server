import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { col } from "./config/db.js";
import { h, HttpError } from "./utils/helpers.js";
import aiRoutes from "./routes/ai.routes.js";
import documentRoutes from "./routes/documents.routes.js";
import guideRoutes from "./routes/guides.routes.js";
import feedbackRoutes from "./routes/feedback.routes.js";
import userRoutes from "./routes/users.routes.js";
import adminRoutes from "./routes/admin.routes.js";

const app = express();
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: (process.env.CLIENT_URL || "http://localhost:3000").split(",").map((s) => s.trim()) }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => res.json({ name: "Sohoj API", status: "ok" }));
app.get("/api/health", (_req, res) => res.json({ ok: true }));

// Public shared result (only when the owner made it public)
app.get("/api/shared/:shareId", h(async (req, res) => {
  const d = await (await col("documents")).findOne(
    { shareId: req.params.shareId, isPublic: true },
    { projection: { userEmail: 0, original: 0, isPublic: 0 } }
  );
  if (!d) throw new HttpError(404, "This shared page is not available.");
  res.json(d);
}));

app.use("/api/ai", aiRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/guides", guideRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);

app.use((_req, res) => res.status(404).json({ message: "Route not found." }));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.code === "LIMIT_FILE_SIZE") return res.status(400).json({ message: "Image is too large. Maximum 4 MB." });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 && !err.status ? "Something went wrong on the server." : err.message });
});

export default app;
