import { MongoClient, type Db } from "mongodb";
import { isDemoOnly } from "./config";
import { seedIfEmpty } from "./seed";
import type { ApartmentDoc, BuildingDoc, ExpenseDoc, FileDoc, IssueDoc, PaymentDoc, SuggestionDoc, UserDoc } from "./types";

// Cached on globalThis so warm serverless invocations and dev hot reloads reuse one connection.
const cache = globalThis as typeof globalThis & { __korpusiDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  cache.__korpusiDb ??= connect().catch((error) => {
    cache.__korpusiDb = undefined;
    throw error;
  });
  return cache.__korpusiDb;
}

async function connect(): Promise<Db> {
  const db = await openDatabase();
  await ensureIndexes(db);
  await seedIfEmpty(db);
  return db;
}

async function openDatabase(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (uri) {
    const client = new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 10_000 });
    await client.connect();
    return client.db(process.env.MONGODB_DB || "korpusi");
  }
  // shortcut: each Vercel instance has its own copy that resets on restart; set MONGODB_URI to keep data.
  if (process.env.NODE_ENV !== "production" || isDemoOnly()) {
    console.log("[db] MONGODB_URI is empty: using temporary in-memory data from data.json.");
    return (await import("./local-db")).createLocalDb();
  }
  throw new Error("MONGODB_URI is not set. Add your MongoDB Atlas connection string to the environment variables.");
}

async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("buildings").createIndex({ inviteCode: 1 }, { unique: true }),
    db.collection("apartments").createIndex({ buildingId: 1, number: 1 }, { unique: true }),
    // Guarantees that one apartment cannot pay for the same month twice.
    db.collection("payments").createIndex({ apartmentId: 1, period: 1 }, { unique: true }),
    db.collection("payments").createIndex({ buildingId: 1 }),
    db.collection("expenses").createIndex({ buildingId: 1, date: -1 }),
    db.collection("issues").createIndex({ buildingId: 1, createdAt: -1 }),
    db.collection("suggestions").createIndex({ buildingId: 1 }),
  ]);
}

export async function collections() {
  const db = await getDb();
  return {
    buildings: db.collection<BuildingDoc>("buildings"),
    apartments: db.collection<ApartmentDoc>("apartments"),
    users: db.collection<UserDoc>("users"),
    payments: db.collection<PaymentDoc>("payments"),
    expenses: db.collection<ExpenseDoc>("expenses"),
    issues: db.collection<IssueDoc>("issues"),
    suggestions: db.collection<SuggestionDoc>("suggestions"),
    files: db.collection<FileDoc>("files"),
  };
}

export const isDuplicateKey = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === 11000;
