import { espnGet } from "./client";
import { getSimScores, isSimEvent } from "@/lib/sim/tournament";
import type { EspnScoreboardEvent } from "./types";

/** One golfer's score for one round. */
export type RoundScore = {
  /** Strokes relative to par for the round. */
  toPar: number;
  /** Holes played when the round is still in progress; null once it is finished. */
  thru: number | null;
};

export type EventScores = {
  /** True once ESPN marks the whole event final. */
  complete: boolean;
  /** Per golfer (ESPN athlete id): index 0 is round 1. null = not played (yet). */
  rounds: Map<string, (RoundScore | null)[]>;
};

/** ESPN writes to-par as "E", "+3" or "-5"; "-" or empty means no score. */
function parseToPar(display: string | undefined) {
  if (display === "E") return 0;
  if (display && /^[+-]\d+$/.test(display)) return Number(display);
  return null;
}

function ymd(date: Date) {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

const HOLES_IN_ROUND = 18;

/** Round-by-round scores for every golfer in an event. */
export async function getEventScores(event: {
  id: string;
  startDate: Date;
  endDate: Date;
}): Promise<EventScores> {
  if (isSimEvent(event.id)) return getSimScores(event);
  const data = await espnGet<{ events?: EspnScoreboardEvent[] }>(
    `/scoreboard?dates=${ymd(event.startDate)}-${ymd(event.endDate)}`,
  );
  const match = data.events?.find((e) => e.id === event.id);
  const competitors = match?.competitions?.[0]?.competitors ?? [];

  const rounds = new Map<string, (RoundScore | null)[]>();
  for (const competitor of competitors) {
    if (!competitor.id) continue;
    const perRound: (RoundScore | null)[] = [];
    for (const line of competitor.linescores ?? []) {
      const toPar = parseToPar(line.displayValue);
      const holes = line.linescores?.length ?? 0;
      // No holes and no score means the golfer didn't play this round.
      perRound[line.period - 1] =
        toPar === null || holes === 0
          ? null
          : { toPar, thru: holes < HOLES_IN_ROUND ? holes : null };
    }
    rounds.set(competitor.id, perRound);
  }
  return { complete: match?.status?.type?.completed === true, rounds };
}
