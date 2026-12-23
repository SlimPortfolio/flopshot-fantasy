import { espnGet } from "./client";
import { getSimField, isSimEvent } from "@/lib/sim/tournament";
import { compareByLastName } from "@/lib/draft/nameSort";
import type { EspnScoreboardEvent } from "./types";

export type FieldGolfer = { id: string; name: string; rank: number };

/** YYYYMMDD in UTC, the format ESPN's `dates` filter expects. */
function ymd(date: Date) {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

/**
 * Every golfer in an event's field, alphabetical by last name. We don't have a
 * pre-tournament ranking source yet, so `rank` is just the position in that list
 * and says nothing about how strong a golfer is.
 */
export async function getEventField(event: {
  id: string;
  startDate: Date;
  endDate: Date;
}): Promise<FieldGolfer[]> {
  if (isSimEvent(event.id)) return getSimField();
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
    golfers.push({ id: c.id, name, rank: index + 1 });
  });
  return golfers
    .sort(compareByLastName)
    .map((g, i) => ({ ...g, rank: i + 1 }));
}
