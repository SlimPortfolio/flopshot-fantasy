"use server";

import { ObjectId } from "mongodb";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { getCollections } from "@/lib/db/collections";
import { advanceDraft, availableGolfers, commitPick, onTheClock, toSnapshot } from "@/lib/draft/engine";
import type { DraftActionResult } from "@/lib/draft/types";
import type { GameDoc } from "@/models/types";

/**
 * The game, if this user is allowed to see its draft: a player in it, or a member
 * of its league. Uses auth() only (no Clerk API call) because polling hits this often.
 */
async function loadGameFor(gameIdRaw: string): Promise<{ game: GameDoc; userId: string } | null> {
  const { userId } = await auth();
  if (!userId || !ObjectId.isValid(gameIdRaw)) return null;

  const { leagues, games } = await getCollections();
  const game = await games.findOne({ _id: new ObjectId(gameIdRaw) });
  if (!game) return null;

  if (game.participants.some((p) => p.userId === userId)) return { game, userId };
  if (game.leagueId) {
    const member = await leagues.findOne(
      { _id: game.leagueId, "members.userId": userId },
      { projection: { _id: 1 } },
    );
    if (member) return { game, userId };
  }
  return null;
}

/** When a draft ends, the game and league pages need to show the new stage. */
function refreshPagesIfDone(game: GameDoc) {
  if (game.status === "drafting") return;
  revalidatePath(`/games/${game._id.toHexString()}`);
  if (game.leagueId) revalidatePath(`/leagues/${game.leagueId.toHexString()}`);
}

/** Latest picks and clock. Also makes any bot or timed-out pick that is due. */
export async function pollDraft(gameId: string): Promise<DraftActionResult> {
  const found = await loadGameFor(gameId);
  if (!found) return { error: "Game not found." };

  const game = (await advanceDraft(found.game._id)) ?? found.game;
  refreshPagesIfDone(game);
  return { snapshot: toSnapshot(game) };
}

/** The signed-in player drafts a golfer, if it is their turn. */
export async function makePick(gameId: string, golferId: string): Promise<DraftActionResult> {
  const found = await loadGameFor(gameId);
  if (!found) return { error: "Game not found." };
  const { game, userId } = found;

  if (game.status !== "drafting" || !game.draft) {
    return { error: "This draft isn't running." };
  }
  if (!game.participants.some((p) => p.userId === userId)) {
    return { error: "You're not a player in this game." };
  }
  const clock = onTheClock(game);
  if (!clock || clock.userId !== userId) {
    return { error: "It's not your turn." };
  }
  if (!availableGolfers(game.draft).some((g) => g.id === golferId)) {
    return { error: "That golfer has already been drafted." };
  }

  const landed = await commitPick(game, userId, golferId, false);
  const { games } = await getCollections();
  const latest = (await games.findOne({ _id: game._id })) ?? game;
  refreshPagesIfDone(latest);
  if (!landed) {
    // Most likely the pick clock expired and an auto-pick got in first.
    return { error: "Your pick didn't go through. The board has been refreshed." };
  }
  return { snapshot: toSnapshot(latest) };
}
