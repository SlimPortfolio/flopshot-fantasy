import "server-only";
import { getDb } from "./mongodb";
import type { GameDoc, LeagueDoc } from "@/models/types";

let indexesReady: Promise<void> | null = null;

function ensureIndexes(db: Awaited<ReturnType<typeof getDb>>) {
  if (!indexesReady) {
    indexesReady = Promise.all([
      // Leagues live in the "rooms" collection (original name).
      db.collection("rooms").createIndex({ code: 1 }, { unique: true }),
      db.collection("rooms").createIndex({ "members.userId": 1 }),
      db.collection("games").createIndex({ code: 1 }, { unique: true }),
      db.collection("games").createIndex({ "participants.userId": 1 }),
      db.collection("games").createIndex({ leagueId: 1, draftAt: 1 }),
    ])
      .then(() => undefined)
      .catch((error) => {
        // Reset so the next request retries instead of caching the failure.
        indexesReady = null;
        throw error;
      });
  }
  return indexesReady;
}

/** Typed collection accessors. Every server-side read or write goes through here. */
export async function getCollections() {
  const db = await getDb();
  await ensureIndexes(db);
  return {
    leagues: db.collection<LeagueDoc>("rooms"),
    games: db.collection<GameDoc>("games"),
  };
}
