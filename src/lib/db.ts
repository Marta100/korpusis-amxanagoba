import type { Db } from "mongodb";
import { connectMongo } from "./mongo-client";
import type { ApartmentDoc, BuildingDoc, ExpenseDoc, FileDoc, IssueDoc, PaymentDoc, ServicePaymentDoc, SuggestionDoc, UserDoc } from "./types";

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
  return db;
}

async function openDatabase(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (uri) {
    const client = await connectMongo(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 10_000 });
    return client.db(process.env.MONGODB_DB || "korpusi");
  }
  if (process.env.NODE_ENV !== "production") {
    console.log("[db] MONGODB_URI is empty: using an empty temporary database that resets on restart.");
    return (await import("./local-db")).createLocalDb();
  }
  throw new Error("MONGODB_URI is not set. Add your MongoDB Atlas connection string to the environment variables.");
}

async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("users").createIndex({ "identities.providerId": 1 }),
    db.collection("buildings").createIndex({ inviteCode: 1 }, { unique: true }),
    db.collection("apartments").createIndex({ buildingId: 1, number: 1 }, { unique: true }),
    // Guarantees that one apartment cannot pay for the same month twice.
    db.collection("payments").createIndex({ apartmentId: 1, period: 1 }, { unique: true }),
    db.collection("payments").createIndex({ buildingId: 1 }),
    db.collection("servicePayments").createIndex({ buildingId: 1, period: 1 }, { unique: true }),
    db.collection("expenses").createIndex({ buildingId: 1, date: -1 }),
    db.collection("issues").createIndex({ buildingId: 1, createdAt: -1 }),
    db.collection("suggestions").createIndex({ buildingId: 1 }),
    // Lets the admin panel sort files without loading the photos themselves into memory.
    db.collection("files").createIndex({ createdAt: -1, _id: 1 }),
  ]);
}

export async function collections() {
  const db = await getDb();
  return {
    buildings: db.collection<BuildingDoc>("buildings"),
    apartments: db.collection<ApartmentDoc>("apartments"),
    users: db.collection<UserDoc>("users"),
    payments: db.collection<PaymentDoc>("payments"),
    servicePayments: db.collection<ServicePaymentDoc>("servicePayments"),
    expenses: db.collection<ExpenseDoc>("expenses"),
    issues: db.collection<IssueDoc>("issues"),
    suggestions: db.collection<SuggestionDoc>("suggestions"),
    files: db.collection<FileDoc>("files"),
  };
}

export const isDuplicateKey = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === 11000;
