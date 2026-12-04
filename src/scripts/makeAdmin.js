// Usage: npm run make-admin -- you@example.com   (the account must already exist)
import "dotenv/config";
import { col, getDb } from "../config/db.js";

const email = process.argv[2];
if (!email) {
  console.log("Usage: npm run make-admin -- email@example.com");
  process.exit(1);
}
const users = await col("users");
const out = await users.updateOne({ email }, { $set: { role: "admin" } });
console.log(out.matchedCount ? `${email} is now an admin.` : "No user found with that email. Sign up first.");
process.exit(0);
