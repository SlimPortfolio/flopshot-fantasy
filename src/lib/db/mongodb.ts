import "server-only";
import { MongoClient, type Db } from "mongodb";

// One client per server process, reused across requests. On Vercel each
// function instance keeps its own cached client; on `next dev` the global
// survives hot reloads so we don't open a new connection on every save.
const globalForMongo = globalThis as unknown as {
  mongoClientPromise?: Promise<MongoClient>;
};

function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }
  if (!globalForMongo.mongoClientPromise) {
    const client = new MongoClient(uri);
    globalForMongo.mongoClientPromise = client.connect().catch(async (error) => {
      // Don't cache the failure: a warm instance would keep rejecting forever,
      // even after the cause (e.g. the Atlas IP allowlist) is fixed.
      globalForMongo.mongoClientPromise = undefined;
      await client.close().catch(() => {});
      throw error;
    });
  }
  return globalForMongo.mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  return client.db(process.env.MONGODB_DB || "flopshot-fantasy");
}
