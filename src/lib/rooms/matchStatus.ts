/**
 * Where a room event sits in time, from the viewer's perspective.
 *
 * - future:  the draft hasn't started yet
 * - present: the draft time has arrived and the event hasn't ended
 * - past:    the event has ended
 */
export type MatchStatus = "future" | "present" | "past";

export function matchStatus(
  event: { draftAt: Date; endDate: Date },
  now: Date = new Date(),
): MatchStatus {
  if (now.getTime() < event.draftAt.getTime()) return "future";
  if (now.getTime() > event.endDate.getTime()) return "past";
  return "present";
}
