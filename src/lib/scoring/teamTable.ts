import type { EventScores } from "@/lib/espn/scores";
import type { MissedDayScoring } from "@/models/types";

/** All four rounds count. */
export const ROUNDS = 4;

export type DayCell = {
  /** Score to par for the day, or null when there is nothing to show yet. */
  toPar: number | null;
  /** Holes played if the golfer is mid-round; null otherwise. */
  thru: number | null;
  /** True when the golfer didn't play and the game's missed-day rule filled the score in. */
  filled: boolean;
};

export type TeamRow = {
  golferId: string;
  name: string;
  days: DayCell[];
  total: number | null;
};

export type TeamTable = {
  rows: TeamRow[];
  dayTotals: (number | null)[];
  teamTotal: number | null;
};

function sum(values: (number | null)[]) {
  const present = values.filter((v): v is number => v !== null);
  return present.length === 0 ? null : present.reduce((a, b) => a + b, 0);
}

/**
 * Scores for one team, day by day. A golfer who didn't play a day (missed the cut,
 * withdrew) gets the game's missed-day score, but only once that day is settled:
 * either the next round has started somewhere in the field or the event is over.
 * Before that they may just not have teed off yet.
 */
export function buildTeamTable(
  golfers: { id: string; name: string }[],
  scores: EventScores | null,
  missedDay: MissedDayScoring,
): TeamTable {
  const fieldRounds = [...(scores?.rounds.values() ?? [])];

  // The worst finished score posted in the whole field, for each day.
  const worstByDay = Array.from({ length: ROUNDS }, (_, d) => {
    const finished = fieldRounds
      .map((r) => r[d])
      .filter((r): r is NonNullable<typeof r> => !!r && r.thru === null)
      .map((r) => r.toPar);
    return finished.length ? Math.max(...finished) : null;
  });

  const settled = Array.from({ length: ROUNDS }, (_, d) => {
    if (!scores) return false;
    return scores.complete || fieldRounds.some((r) => !!r[d + 1]);
  });

  const missedScore = (day: number) =>
    missedDay.mode === "fixed-penalty" ? (missedDay.penaltyStrokes ?? 0) : worstByDay[day];

  const rows: TeamRow[] = golfers.map((golfer) => {
    const golferRounds = scores?.rounds.get(golfer.id) ?? [];
    const days: DayCell[] = Array.from({ length: ROUNDS }, (_, d) => {
      const round = golferRounds[d];
      if (round) return { toPar: round.toPar, thru: round.thru, filled: false };
      if (scores && settled[d]) {
        const filledScore = missedScore(d);
        if (filledScore !== null) return { toPar: filledScore, thru: null, filled: true };
      }
      return { toPar: null, thru: null, filled: false };
    });
    return { golferId: golfer.id, name: golfer.name, days, total: sum(days.map((c) => c.toPar)) };
  });

  const dayTotals = Array.from({ length: ROUNDS }, (_, d) => sum(rows.map((r) => r.days[d].toPar)));
  return { rows, dayTotals, teamTotal: sum(dayTotals) };
}

/** 0 -> "E", 3 -> "+3", -5 -> "-5". */
export function formatToPar(value: number | null) {
  if (value === null) return "—";
  if (value === 0) return "E";
  return value > 0 ? `+${value}` : String(value);
}
