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
  linescores?: { period: number; value: number; displayValue: string }[];
};
