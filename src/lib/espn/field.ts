import { espnGet } from "./client";
import type { EspnScoreboardEvent } from "./types";

export type FieldGolfer = { id: string; name: string; rank: number };

/** YYYYMMDD in UTC, the format ESPN's `dates` filter expects. */
function ymd(date: Date) {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

/**
 * Every golfer in an event's field. For a completed event the rank is the final
 * finishing position, which stands in for "how strong is this golfer" until we
 * have a real pre-tournament ranking source.
 */
export async function getEventField(event: {
  id: string;
  startDate: Date;
  endDate: Date;
}): Promise<FieldGolfer[]> {
  const data = await espnGet<{ events?: EspnScoreboardEvent[] }>(
    `/scoreboard?dates=${ymd(event.startDate)}-${ymd(event.endDate)}`,
  );
  const match = data.events?.find((e) => e.id === event.id);
  const competitors = match?.competitions?.[0]?.competitors ?? [];

  const seen = new Set<string>();
  const golfers: FieldGolfer[] = [];
  competitors.forEach((c, index) => {
    const name = c.athlete?.displayName ?? c.athlete?.fullName;
    // Team events list teams without an athlete; skip anything we can't name.
    if (!c.id || !name || seen.has(c.id)) return;
    seen.add(c.id);
    golfers.push({ id: c.id, name, rank: c.order ?? index + 1 });
  });
  return golfers.sort((a, b) => a.rank - b.rank).map((g, i) => ({ ...g, rank: i + 1 }));
}
