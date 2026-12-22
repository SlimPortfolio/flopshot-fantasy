import type { GameDoc, LeagueDoc } from "@/models/types";

/** The three stages a game moves through, plus the finished state. */
export const STAGE_LABELS: Record<GameDoc["status"], string> = {
  scheduled: "Pre-draft",
  drafting: "Draft",
  live: "Tournament",
  final: "Complete",
};

/** A game's host is its creator, or any host of the league it belongs to. */
export function isGameHost(
  game: Pick<GameDoc, "createdBy">,
  league: Pick<LeagueDoc, "members"> | null,
  userId: string,
) {
  return (
    game.createdBy === userId ||
    !!league?.members.some((m) => m.userId === userId && m.role === "host")
  );
}

/** A draft needs at least two players to be worth running. */
export const MIN_DRAFT_PLAYERS = 2;

/** True once every pick is made, whether the tournament is underway or scored. */
export function isDraftComplete(game: Pick<GameDoc, "status">) {
  return game.status === "live" || game.status === "final";
}
