// Shapes for the ESPN golf responses we depend on.
// Keep every ESPN field name in this folder so a provider change only touches src/lib/espn.

export type EspnCalendarEntry = {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
};

export type EspnCompetitor = {
  id: string;
  athlete: { fullName: string; displayName: string };
  score: string;
  /** Finishing position for a completed event, 1 = winner. */
  order?: number;
  /**
   * One entry per round. `value` is strokes, `displayValue` the score to par ("-5", "E",
   * "+2", or "-" if the round wasn't played). Its own `linescores` are the holes played.
   */
  linescores?: {
    period: number;
    value: number;
    displayValue: string;
    linescores?: unknown[];
  }[];
};

export type EspnScoreboardEvent = {
  id: string;
  /** Start time, ISO 8601. */
  date?: string;
  endDate?: string;
  name: string;
  status?: { type?: { completed?: boolean } };
  competitions?: { competitors?: Partial<EspnCompetitor>[] }[];
};
