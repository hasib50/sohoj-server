import app from "./app.js";
import { getDb } from "./config/db.js";

const port = process.env.PORT || 5000;
getDb()
  .then(() => app.listen(port, () => console.log(`Sohoj API running on http://localhost:${port}`)))
  .catch((e) => {
    console.error("Could not connect to MongoDB:", e.message);
    process.exit(1);
  });
