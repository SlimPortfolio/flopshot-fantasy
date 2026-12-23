import { espnGetFresh } from "./client";
import type { EspnScoreboardEvent } from "./types";

/** How far back to look for recent results, and how many starts count. */
const WINDOW_DAYS = 180;
const MAX_STARTS = 8;
/** Pulls golfers with very few starts toward the middle of the pack. */
const PRIOR_STARTS = 2;
const DAY_MS = 86_400_000;

function ymd(date: Date) {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

/**
 * A pre-tournament strength score per golfer (ESPN athlete id), lower is better:
 * their average finishing percentile over their most recent starts before
 * `before`. Only completed individual events count, so a finished tournament is
 * ranked by what was known going in, not by its own results. Golfers with no
 * recent starts are absent from the map.
 *
 * The response is large (several MB), so it is fetched uncached. Call it rarely,
 * e.g. once when a draft starts.
 */
export async function getRecentForm(before: Date): Promise<Map<string, number>> {
  const from = new Date(before.getTime() - WINDOW_DAYS * DAY_MS);
  const to = new Date(before.getTime() - DAY_MS);
  const data = await espnGetFresh<{ events?: EspnScoreboardEvent[] }>(
    `/scoreboard?dates=${ymd(from)}-${ymd(to)}`,
  );

  // Newest first, so the first MAX_STARTS finishes we see per golfer are the latest.
  const events = (data.events ?? [])
    .filter((e) => e.status?.type?.completed === true)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));

  const percentiles = new Map<string, number[]>();
  for (const event of events) {
    const field = (event.competitions?.[0]?.competitors ?? []).filter(
      (c) => c.id && c.athlete && c.order !== undefined,
    );
    if (field.length < 2) continue; // Team events list teams, not golfers.
    for (const c of field) {
      const list = percentiles.get(c.id!) ?? [];
      if (list.length < MAX_STARTS) {
        list.push(c.order! / field.length);
        percentiles.set(c.id!, list);
      }
    }
  }

  const form = new Map<string, number>();
  for (const [id, list] of percentiles) {
    const sum = list.reduce((a, b) => a + b, 0);
    form.set(id, (sum + 0.5 * PRIOR_STARTS) / (list.length + PRIOR_STARTS));
  }
  return form;
}
