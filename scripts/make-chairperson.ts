// npm run make-chairperson -- person@example.com
// Sign-up always creates residents; this is the only way to promote a real account.
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const email = process.argv[2]?.trim().toLowerCase();
if (!uri || !email) {
  console.error("Usage: npm run make-chairperson -- <email>  (needs MONGODB_URI in .env.local)");
  process.exit(1);
}
const client = await new MongoClient(uri).connect();
const result = await client.db(process.env.MONGODB_DB || "korpusi").collection("users")
  .updateOne({ email }, { $set: { role: "chairperson" }, $unset: { pending: "" } });
console.log(result.matchedCount ? `${email} is now an approved chairperson.` : `No account found for ${email}.`);
await client.close();
