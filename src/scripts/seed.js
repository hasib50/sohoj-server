// Usage: npm run seed        (adds guides only if the collection is empty)
//        npm run seed -- --reset   (deletes all guides, then adds them again)
import "dotenv/config";
import { col } from "../config/db.js";
import guides from "./guides.data.js";

const c = await col("guides");
if (process.argv.includes("--reset")) await c.deleteMany({});
if ((await c.countDocuments()) > 0) {
  console.log("Guides already exist. Use:  npm run seed -- --reset   to replace them.");
} else {
  const now = Date.now();
  await c.insertMany(guides.map((g, i) => ({ ...g, createdBy: "seed", createdAt: new Date(now - i * 60000) })));
  console.log(`Inserted ${guides.length} guides.`);
}
process.exit(0);
