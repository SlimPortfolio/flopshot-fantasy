import type { ObjectId } from "mongodb";

export type DraftOrder = "snake" | "straight";

export type ScoringMode = "worst-day" | "fixed-penalty";

/** Score for a day a golfer did not play (missed cut or withdrawal). */
export type MissedDayScoring = {
  mode: ScoringMode;
  /** Only used when mode is "fixed-penalty". Strokes added per missing day. */
  penaltyStrokes: number | null;
};

export type LeagueMember = {
  userId: string;
  displayName: string;
  role: "host" | "member";
  joinedAt: Date;
};

/**
 * A league is a season-long group of people. It is stored in the "rooms"
 * collection (its original name) so existing data keeps working.
 */
export type LeagueDoc = {
  _id: ObjectId;
  name: string;
  /** Short join code. Unique across leagues. */
  code: string;
  createdBy: string;
  createdAt: Date;
  members: LeagueMember[];
};

export type GameParticipant = {
  userId: string;
  displayName: string;
  joinedAt: Date;
};

/** Money is tracked in integer cents to avoid floating-point rounding. */
export type BuyIn = {
  amountCents: number;
  currency: "USD";
};

export type PrizePayout = {
  place: number;
  /** Share of the prize pool, 0-100. All payouts for a game add up to 100. */
  percent: number;
};

/** A finished game's standing for one participant. Written once scoring runs. */
export type GameResult = {
  place: number;
  userId: string;
  displayName: string;
  /** Total strokes relative to par across the scored rounds. */
  score: number;
};

/**
 * A game is a single fantasy contest tied to one PGA Tour event. It stands on
 * its own (own join code and players) and may optionally belong to a league.
 */
export type GameDoc = {
  _id: ObjectId;
  /** Short join code. Unique across games. */
  code: string;
  name: string;
  /** ESPN event id, e.g. "401811927". */
  tournamentId: string;
  tournamentName: string;
  startDate: Date;
  endDate: Date;
  /** Set when the game is attached to a league; null for a standalone game. */
  leagueId: ObjectId | null;
  createdBy: string;
  createdAt: Date;
  participants: GameParticipant[];
  draftAt: Date;
  draftOrder: DraftOrder;
  /** Seconds per pick. null means no timer. */
  pickTimerSeconds: number | null;
  missedDayScoring: MissedDayScoring;
  buyIn: BuyIn;
  payouts: PrizePayout[];
  status: "scheduled" | "drafting" | "live" | "final";
  /** Final standings, best first. Absent until the game has been scored. */
  results?: GameResult[];
};
