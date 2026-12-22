import type { EventScores } from "@/lib/espn/scores";
import type { GameDoc, GameResult } from "@/models/types";
import { buildTeamTable } from "./teamTable";

/**
 * Final standings for a game whose event is over: lowest team total wins. Teams
 * tied on score share a place, and share the prize money for the places they
 * span (two teams tied for first split the 1st and 2nd place payouts).
 * Returns null if no team has a score, so we never finalize on empty data.
 */
export function computeResults(game: GameDoc, scores: EventScores): GameResult[] | null {
  const draft = game.draft;
  if (!draft) return null;

  const names = new Map(draft.pool.map((g) => [g.id, g.name]));
  const teams = game.participants.map((p) => ({
    userId: p.userId,
    displayName: p.displayName,
    total: buildTeamTable(
      draft.picks
        .filter((pick) => pick.userId === p.userId)
        .map((pick) => ({ id: pick.golferId, name: names.get(pick.golferId) ?? "" })),
      scores,
      game.missedDayScoring,
    ).teamTotal,
  }));
  if (teams.every((t) => t.total === null)) return null;

  // Lowest first; teams with no score at the bottom; names keep ties stable.
  teams.sort((a, b) => {
    if (a.total === null || b.total === null) {
      return a.total === b.total ? a.displayName.localeCompare(b.displayName) : a.total === null ? 1 : -1;
    }
    return a.total - b.total || a.displayName.localeCompare(b.displayName);
  });

  const pool = game.buyIn.amountCents * game.participants.length;
  const prizeForPlace = (place: number) => {
    const payout = game.payouts.find((p) => p.place === place);
    return payout ? Math.round((pool * payout.percent) / 100) : 0;
  };

  const results: GameResult[] = [];
  for (let start = 0; start < teams.length; ) {
    let end = start + 1;
    while (end < teams.length && teams[end].total === teams[start].total) end++;

    const place = start + 1;
    const group = teams.slice(start, end);
    // Unscored teams win nothing; everyone else splits the spanned places' prizes.
    let pot = 0;
    if (teams[start].total !== null) {
      for (let p = place; p <= end; p++) pot += prizeForPlace(p);
    }
    const each = Math.floor(pot / group.length);
    const extraCents = pot - each * group.length;
    group.forEach((team, i) => {
      results.push({
        place,
        userId: team.userId,
        displayName: team.displayName,
        score: team.total ?? 0,
        // Leftover cents go to the first teams in the tie so the pot is paid out exactly.
        prizeCents: each + (i < extraCents ? 1 : 0),
      });
    });
    start = end;
  }
  return results;
}
