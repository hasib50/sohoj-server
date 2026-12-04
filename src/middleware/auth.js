import { createRemoteJWKSet, jwtVerify } from "jose";
import { col } from "../config/db.js";

// BetterAuth (running inside the Next.js app) publishes its public keys here.
let jwks;
const getJwks = () =>
  (jwks ??= createRemoteJWKSet(new URL(`${process.env.CLIENT_URL.split(",")[0]}/api/auth/jwks`)));

/** Verifies the Bearer JWT, then loads the fresh user (and role) from MongoDB. */
export async function verifyToken(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Please sign in first." });

    const { payload } = await jwtVerify(token, getJwks());
    const users = await col("users");
    const user = await users.findOne({ email: payload.email });
    if (!user) return res.status(401).json({ message: "Account not found." });

    req.user = { id: String(user._id), email: user.email, name: user.name, role: user.role || "user" };
    next();
  } catch (err) {
    res.status(401).json({ message: "Your session expired. Please sign in again." });
  }
}

export const verifyUser = (req, res, next) =>
  req.user ? next() : res.status(401).json({ message: "Please sign in first." });

export const verifyAdmin = (req, res, next) =>
  req.user?.role === "admin" ? next() : res.status(403).json({ message: "Admins only." });
