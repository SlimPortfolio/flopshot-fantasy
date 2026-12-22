import "server-only";
import { getCollections } from "@/lib/db/collections";
import { getEventScores, type EventScores } from "@/lib/espn/scores";
import { computeResults } from "./results";
import type { GameDoc } from "@/models/types";

/**
 * Moves a game from the tournament stage to final once ESPN reports the event
 * complete, saving the standings and prizes. Safe to call on every page view:
 * it does nothing for games that aren't in the tournament stage, and it skips
 * the ESPN request until the event's dates have started to pass.
 * Returns the game as it now stands.
 */
export async function settleGame(game: GameDoc, known?: EventScores | null): Promise<GameDoc> {
  if (game.status !== "live" || !game.draft) return game;
  if (!known && game.startDate.getTime() > Date.now()) return game;

  let scores = known ?? null;
  if (!scores) {
    try {
      scores = await getEventScores({
        id: game.tournamentId,
        startDate: game.startDate,
        endDate: game.endDate,
      });
    } catch {
      return game; // ESPN unreachable: try again on the next view.
    }
  }
  if (!scores.complete) return game;

  const results = computeResults(game, scores);
  if (!results) return game;

  const { games } = await getCollections();
  // The status filter means two people viewing at once can't both write.
  await games.updateOne({ _id: game._id, status: "live" }, { $set: { status: "final", results } });
  return (await games.findOne({ _id: game._id })) ?? game;
}
