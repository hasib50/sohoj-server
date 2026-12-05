// Usage: npm run seed-users              (adds 10 demo users for the admin Users page)
//        npm run seed-users -- --remove  (deletes only these demo users)
import "dotenv/config";
import { col } from "../config/db.js";

const PEOPLE = [
  ["Nusrat Jahan", "nusrat.jahan"],
  ["Tanvir Ahmed", "tanvir.ahmed"],
  ["Sumaiya Akter", "sumaiya.akter"],
  ["Mehedi Hasan", "mehedi.hasan"],
  ["Farzana Yasmin", "farzana.yasmin"],
  ["Imran Hossain", "imran.hossain"],
  ["Rokeya Begum", "rokeya.begum"],
  ["Abdul Malek", "abdul.malek"],
  ["Shirin Sultana", "shirin.sultana"],
  ["Jahid Hasan", "jahid.hasan"],
];

const c = await col("users");

if (process.argv.includes("--remove")) {
  const out = await c.deleteMany({ demo: true });
  console.log(`Removed ${out.deletedCount} demo users.`);
  process.exit(0);
}

const DAY = 24 * 60 * 60 * 1000;
let added = 0;
for (const [i, [name, handle]] of PEOPLE.entries()) {
  const email = `${handle}@example.com`;
  if (await c.findOne({ email })) continue; // already there, skip
  const at = new Date(Date.now() - (i + 1) * 1.5 * DAY);
  await c.insertOne({
    name, email, emailVerified: false, image: null, role: "user",
    phone: "", bio: "", demo: true, createdAt: at, updatedAt: at,
  });
  added++;
}
console.log(added ? `Added ${added} demo users.` : "Demo users already exist. Nothing to add.");
process.exit(0);