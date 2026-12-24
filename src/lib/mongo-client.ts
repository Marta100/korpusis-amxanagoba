import dns from "node:dns/promises"; // the driver uses this API; servers set on "node:dns" may not reach it
import { MongoClient, type MongoClientOptions } from "mongodb";

/** Connects to MongoDB. Everything that needs the real database goes through here. */
export function connectMongo(uri: string, options?: MongoClientOptions): Promise<MongoClient> {
  // On some Windows PCs Node cannot read the system's DNS servers and asks 127.0.0.1, so "mongodb+srv" names are never found.
  if (process.platform === "win32" && dns.getServers().join() === "127.0.0.1") dns.setServers(["1.1.1.1", "8.8.8.8"]);
  return new MongoClient(uri, options).connect();
}
