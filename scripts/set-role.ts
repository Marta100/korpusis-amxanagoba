// npm run make-chairperson -- person@example.com   hands an existing building to another resident
// npm run make-admin -- person@example.com         opens the admin panel, with every building's data, to this account
import { connectMongo } from "../src/lib/mongo-client";

const uri = process.env.MONGODB_URI;
const role = process.argv[2];
const email = process.argv[3]?.trim().toLowerCase();
if (!uri || !email || (role !== "chairperson" && role !== "admin")) {
  console.error("Usage: npm run make-chairperson -- <email>  or  npm run make-admin -- <email>  (needs MONGODB_URI in .env.local)");
  process.exit(1);
}
const client = await connectMongo(uri);
const result = await client.db(process.env.MONGODB_DB || "korpusi").collection("users")
  .updateOne({ email }, { $set: { role }, $unset: { pending: "", deactivatedAt: "" } });
console.log(result.matchedCount ? `${email} is now an approved ${role}.` : `No account found for ${email}.`);
await client.close();
