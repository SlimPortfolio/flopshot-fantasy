"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { getCollections } from "@/lib/db/collections";
import { requireUser } from "@/lib/auth/requireUser";
import { testToolsEnabled } from "@/lib/espn/schedule";
import { isGameHost } from "@/lib/games/stage";
import { isSimEvent } from "@/lib/sim/tournament";

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

export type SimStep = "day" | "start" | "end";

/**
 * Test tools only: makes time pass for a fake-tournament game by moving its dates
 * earlier. Everything else (stages, scores, results) already keys off those dates,
 * so the game behaves exactly as it would if the real clock had moved.
 */
export async function advanceSimGame(gameId: string, step: SimStep): Promise<{ error: string } | undefined> {
  const { userId } = await requireUser();
  if (!testToolsEnabled()) return { error: "Test tools are turned off." };
  if (!ObjectId.isValid(gameId)) return { error: "Game not found." };

  const { leagues, games } = await getCollections();
  const game = await games.findOne({ _id: new ObjectId(gameId) });
  if (!game || !isSimEvent(game.tournamentId)) return { error: "Only test games can be moved in time." };
  const league = game.leagueId
    ? await leagues.findOne({ _id: game.leagueId }, { projection: { members: 1 } })
    : null;
  if (!isGameHost(game, league, userId)) return { error: "Only the host can move a test game in time." };

  const now = Date.now();
  let shiftMs: number;
  if (step === "day") shiftMs = DAY_MS;
  else if (step === "start") shiftMs = game.startDate.getTime() - now + MINUTE_MS;
  else shiftMs = game.endDate.getTime() - now + MINUTE_MS;
  if (shiftMs <= 0) return { error: "The game is already past that point." };

  const earlier = (field: string) => ({
    $dateSubtract: { startDate: field, unit: "millisecond", amount: shiftMs },
  });
  await games.updateOne({ _id: game._id }, [
    { $set: { draftAt: earlier("$draftAt"), startDate: earlier("$startDate"), endDate: earlier("$endDate") } },
  ] as never);
  revalidatePath(`/games/${gameId}`);
  revalidatePath("/games");
  revalidatePath("/");
}
