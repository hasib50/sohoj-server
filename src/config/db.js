import { MongoClient } from "mongodb";

let clientPromise;

export function getDb() {
  if (!clientPromise) {
    if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing in .env");
    clientPromise = new MongoClient(process.env.MONGODB_URI).connect();
  }
  return clientPromise.then((c) => c.db(process.env.DB_NAME || "sohoj"));
}

export const col = async (name) => (await getDb()).collection(name);
