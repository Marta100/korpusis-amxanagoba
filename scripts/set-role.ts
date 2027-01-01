// npm run make-chairperson -- person@example.com   hands an existing building to another resident
// npm run make-admin                               opens the admin panel to the ADMIN_EMAIL account and takes it out of its building
import { connectMongo } from "../src/lib/mongo-client";
import { ADMIN_EMAIL, type ApartmentDoc, type UserDoc } from "../src/lib/types";

const uri = process.env.MONGODB_URI;
const role = process.argv[2];
const email = role === "admin" ? ADMIN_EMAIL : process.argv[3]?.trim().toLowerCase();
if (!uri || !email || (role !== "chairperson" && role !== "admin")) {
  console.error("Usage: npm run make-chairperson -- <email>  or  npm run make-admin  (needs MONGODB_URI in .env.local)");
  process.exit(1);
}
const client = await connectMongo(uri);
const db = client.db(process.env.MONGODB_DB || "korpusi");
const users = db.collection<UserDoc>("users");
const approve = { $unset: { pending: "", deactivatedAt: "" } } as const;
// Someone without a building cannot be its chairperson.
const before = await users.findOneAndUpdate({ email, ...(role === "chairperson" ? { buildingId: { $ne: "" } } : {}) }, {
  $set: { role, ...(role === "admin" ? { buildingId: "", apartmentId: "", apartmentNumber: 0 } : {}) }, ...approve,
});
// The apartment they leave is empty again unless someone else lives there.
if (role === "admin" && before?.apartmentId && !(await users.findOne({ apartmentId: before.apartmentId }))) {
  await db.collection<ApartmentDoc>("apartments").updateOne({ _id: before.apartmentId }, { $set: { owner: "" } });
}
console.log(before ? `${email} is now an approved ${role}.` : `No account with a building found for ${email}.`);
await client.close();
