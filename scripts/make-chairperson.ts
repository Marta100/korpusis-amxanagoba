// npm run make-chairperson -- person@example.com
// Hands an existing building to another resident, for example after the chairperson changes.
import { connectMongo } from "../src/lib/mongo-client";

const uri = process.env.MONGODB_URI;
const email = process.argv[2]?.trim().toLowerCase();
if (!uri || !email) {
  console.error("Usage: npm run make-chairperson -- <email>  (needs MONGODB_URI in .env.local)");
  process.exit(1);
}
const client = await connectMongo(uri);
const result = await client.db(process.env.MONGODB_DB || "korpusi").collection("users")
  .updateOne({ email }, { $set: { role: "chairperson" }, $unset: { pending: "", deactivatedAt: "" } });
console.log(result.matchedCount ? `${email} is now an approved chairperson.` : `No account found for ${email}.`);
await client.close();
