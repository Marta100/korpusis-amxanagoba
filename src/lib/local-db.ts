import { aggregate, find, update } from "mingo";
import type { Db } from "mongodb";

// A temporary in-memory stand-in for MongoDB, used when MONGODB_URI is empty in local development.
// It runs no separate program, so it also works where Windows blocks mongod.exe.
// It covers just the calls this app makes; anything else fails loudly. Data is lost on restart.

type Doc = Record<string, unknown> & { _id: string };
type Filter = Record<string, unknown>;

class DuplicateKeyError extends Error {
  code = 11000;
  constructor(collection: string) {
    super(`E11000 duplicate key error in ${collection}`);
  }
}

class LocalCollection {
  private docs: Doc[] = [];
  private uniqueKeys: string[][] = [["_id"]];
  constructor(private name: string) {}

  async createIndex(keys: Record<string, unknown>, options?: { unique?: boolean }) {
    if (options?.unique) this.uniqueKeys.push(Object.keys(keys));
  }

  private match = (filter: Filter) => find(this.docs, filter).all() as Doc[];

  private assertUnique(doc: Doc, replaces?: Doc) {
    const clash = this.uniqueKeys.some((keys) =>
      this.docs.some((other) => other !== replaces && keys.every((k) => other[k] === doc[k])));
    if (clash) throw new DuplicateKeyError(this.name);
  }

  find(filter: Filter, options?: { projection?: Record<string, 0 | 1> }) {
    let cursor = find(this.docs, filter, options?.projection);
    const api = {
      sort: (spec: Record<string, 1 | -1>) => ((cursor = cursor.sort(spec)), api),
      skip: (n: number) => ((cursor = cursor.skip(n)), api),
      limit: (n: number) => (n > 0 && (cursor = cursor.limit(n)), api), // in MongoDB, 0 means no limit
      toArray: async () => structuredClone(cursor.all()),
    };
    return api;
  }

  async findOne(filter: Filter) {
    return structuredClone(this.match(filter)[0] ?? null);
  }

  async countDocuments(filter: Filter = {}) {
    return this.match(filter).length;
  }

  async insertOne(doc: Doc) {
    this.assertUnique(doc);
    this.docs.push(structuredClone(doc));
  }

  async insertMany(docs: Doc[]) {
    for (const doc of docs) await this.insertOne(doc);
  }

  async updateOne(filter: Filter, change: Record<string, Filter>, options?: { upsert?: boolean }) {
    const doc = this.match(filter)[0];
    if (!doc) {
      if (options?.upsert) await this.insertOne({ ...filter, ...change.$set, ...change.$setOnInsert } as Doc);
      return { matchedCount: 0 };
    }
    const { $setOnInsert: _ignored, ...rest } = change;
    if (Object.keys(rest).length) {
      const next = structuredClone(doc);
      update(next, structuredClone(rest));
      this.assertUnique(next, doc);
      this.docs[this.docs.indexOf(doc)] = next;
    }
    return { matchedCount: 1 };
  }

  async updateMany(filter: Filter, change: Record<string, Filter>) {
    const ids = this.match(filter).map((d) => d._id);
    for (const _id of ids) await this.updateOne({ _id }, change);
    return { matchedCount: ids.length };
  }

  async deleteMany(filter: Filter) {
    const gone = new Set(this.match(filter));
    this.docs = this.docs.filter((d) => !gone.has(d));
    return { deletedCount: gone.size };
  }

  aggregate(pipeline: Record<string, unknown>[]) {
    // Storage sizes exist only in a real database.
    const toArray = async () => ("$collStats" in pipeline[0] ? [] : aggregate(this.docs, pipeline as Parameters<typeof aggregate>[1]));
    return { toArray };
  }

  async deleteOne(filter: Filter) {
    return { deletedCount: (await this.findOneAndDelete(filter)) ? 1 : 0 };
  }

  async findOneAndDelete(filter: Filter) {
    const doc = this.match(filter)[0];
    if (doc) this.docs.splice(this.docs.indexOf(doc), 1);
    return doc ?? null;
  }
}

export function createLocalDb(): Db {
  const collections = new Map<string, LocalCollection>();
  const collection = (name: string) => {
    if (!collections.has(name)) collections.set(name, new LocalCollection(name));
    return collections.get(name)!;
  };
  return { collection } as unknown as Db;
}
