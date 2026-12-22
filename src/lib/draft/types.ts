import type { DraftGolfer, DraftOrder, GameDoc } from "@/models/types";

/** The parts of a draft that change on every pick. This is what polling returns. */
export type DraftSnapshot = {
  status: GameDoc["status"];
  picks: { pickNumber: number; userId: string; golferId: string; auto: boolean }[];
  /** ISO time the player on the clock is auto-picked, or null with no timer. */
  deadline: string | null;
  /** Server clock at send time, so the countdown isn't thrown off by the device clock. */
  serverNow: string;
};

/** The parts that are fixed once the draft starts. Sent once with the page. */
export type DraftSetup = {
  gameId: string;
  gameName: string;
  pool: DraftGolfer[];
  order: string[];
  rounds: number;
  draftOrder: DraftOrder;
  pickTimerSeconds: number | null;
  participants: { userId: string; displayName: string; isBot: boolean }[];
  me: string;
  /** True when the pool is ordered by a finished event's results, so people aren't surprised. */
  usesFinishedResults: boolean;
};

export type DraftActionResult = { error: string } | { snapshot: DraftSnapshot };
