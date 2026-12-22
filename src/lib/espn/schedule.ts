import { espnGet } from "./client";
import type { EspnCalendarEntry } from "./types";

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

/** Full season calendar as ESPN publishes it. */
export async function getSchedule(): Promise<ScheduleEvent[]> {
  const data = await espnGet<ScoreboardResponse>("/scoreboard");
  const calendar = data.leagues?.[0]?.calendar ?? [];
  return calendar.map((entry) => ({
    id: entry.id,
    name: entry.label,
    startDate: entry.startDate,
    endDate: entry.endDate,
  }));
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

/** Events a new game may be tied to. */
export async function getSelectableSchedule(): Promise<ScheduleEvent[]> {
  return allowPastEvents() ? getSchedule() : getUpcomingSchedule();
}
