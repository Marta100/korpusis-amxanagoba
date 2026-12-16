// npm run seed             -> seeds the MONGODB_URI database if it is empty
// npm run seed -- --reset  -> DELETES all app data in that database, then seeds it again
import { MongoClient } from "mongodb";
import { APP_COLLECTIONS, seedIfEmpty } from "../src/lib/seed";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is empty. The in-memory database seeds itself; this script is for a real database.");
  process.exit(1);
}
const client = await new MongoClient(uri).connect();
const db = client.db(process.env.MONGODB_DB || "korpusi");
if (process.argv.includes("--reset")) {
  // deleteMany (rather than drop) keeps the indexes a running app relies on.
  for (const name of APP_COLLECTIONS) await db.collection(name).deleteMany({});
  console.log(`Cleared "${db.databaseName}".`);
}
console.log((await seedIfEmpty(db)) ? "Seeded from data.json." : "Already seeded; nothing changed. Use --reset to start over.");
await client.close();
