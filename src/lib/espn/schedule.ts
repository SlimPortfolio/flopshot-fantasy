import { espnGet } from "./client";
import type { EspnCalendarEntry, EspnScoreboardEvent } from "./types";
import { getSimScheduleEvent } from "@/lib/sim/tournament";

type ScoreboardResponse = {
  leagues?: { calendar?: EspnCalendarEntry[] }[];
};

export type ScheduleEvent = {
  id: string;
  name: string;
  /** ISO timestamps. */
  startDate: string;
  endDate: string;
};

const DAY_MS = 86_400_000;

function ymd(date: Date) {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

/**
 * ESPN's season "calendar" only lists the current calendar year, so once the last
 * event of the year is done it has nothing upcoming even though next season's
 * events are already published. Asking the scoreboard for a date range finds them.
 */
async function getScheduledEvents(): Promise<ScheduleEvent[]> {
  const now = Date.now();
  const data = await espnGet<{ events?: EspnScoreboardEvent[] }>(
    `/scoreboard?dates=${ymd(new Date(now))}-${ymd(new Date(now + 330 * DAY_MS))}`,
  );
  return (data.events ?? []).flatMap((e) =>
    e.date && e.endDate ? [{ id: e.id, name: e.name, startDate: e.date, endDate: e.endDate }] : [],
  );
}

/** Full schedule: ESPN's season calendar plus anything newer the scoreboard knows about. */
export async function getSchedule(): Promise<ScheduleEvent[]> {
  const data = await espnGet<ScoreboardResponse>("/scoreboard");
  const calendar = (data.leagues?.[0]?.calendar ?? []).map((entry) => ({
    id: entry.id,
    name: entry.label,
    startDate: entry.startDate,
    endDate: entry.endDate,
  }));
  // Not essential: if this lookup fails we still have the calendar.
  const extra = await getScheduledEvents().catch(() => []);
  const byId = new Map(calendar.map((e) => [e.id, e]));
  for (const e of extra) byId.set(e.id, e);
  return [...byId.values()].sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
}

/** Events that haven't finished yet. */
export async function getUpcomingSchedule(): Promise<ScheduleEvent[]> {
  const now = Date.now();
  const schedule = await getSchedule();
  return schedule.filter((event) => Date.parse(event.endDate) > now);
}

/**
 * Development switch. When ALLOW_PAST_EVENTS=true, games can be created for any
 * event on the calendar and the "draft before the event starts" rule is skipped.
 * This lets the app be tested between seasons. Never set it in production.
 */
export function allowPastEvents() {
  return process.env.ALLOW_PAST_EVENTS === "true";
}

/**
 * Test tools: when ENABLE_TEST_TOOLS=true, a fake tournament can be picked for new
 * games, practice bots can be added, and hosts get buttons to move a test game's
 * dates so days "pass". Real games are never affected. Turn it off when done testing.
 */
export function testToolsEnabled() {
  return process.env.ENABLE_TEST_TOOLS === "true";
}

/** Practice bots are available in development and when test tools are on. */
export function allowBots() {
  return allowPastEvents() || testToolsEnabled();
}

/** Events a new game may be tied to. */
export async function getSelectableSchedule(): Promise<ScheduleEvent[]> {
  const real = await (allowPastEvents() ? getSchedule() : getUpcomingSchedule());
  return testToolsEnabled() ? [getSimScheduleEvent(), ...real] : real;
}
