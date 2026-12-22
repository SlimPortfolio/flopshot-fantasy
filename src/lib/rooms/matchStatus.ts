/**
 * Where a game sits in time, from the viewer's perspective.
 *
 * - future:  nothing has started: the draft time is ahead and the draft hasn't begun
 * - present: the draft is under way or done, or the event is running
 * - past:    the game is scored (complete), or the event dates have passed
 *
 * The game's saved stage wins over the clock. A draft can finish before its
 * scheduled time, and a game scored early must never read as "not yet started".
 */
export type MatchStatus = "future" | "present" | "past";

type GameStage = "scheduled" | "drafting" | "live" | "final";

export function matchStatus(
  event: { draftAt: Date; endDate: Date; status?: GameStage },
  now: Date = new Date(),
): MatchStatus {
  if (event.status === "final") return "past";
  if (now.getTime() > event.endDate.getTime()) return "past";
  if (event.status === "drafting" || event.status === "live") return "present";
  if (now.getTime() < event.draftAt.getTime()) return "future";
  return "present";
}
