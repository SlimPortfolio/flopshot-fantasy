import type { EventScores, RoundScore } from "@/lib/espn/scores";

/**
 * A fake tournament for testing the whole game lifecycle without waiting for a
 * real event. Everything is derived from the game's own dates and the real clock:
 * moving a game's dates earlier (see shiftGameTime) makes "days pass".
 */
export const SIM_EVENT_ID = "sim-open";
export const SIM_EVENT_NAME = "Simulated Open (test)";
const DAY_MS = 86_400_000;
const ROUNDS = 4;

export const isSimEvent = (id: string) => id.startsWith("sim-");

const NAMES = [
  "Alex Fairway", "Ben Bunker", "Chris Links", "Dan Divot", "Eli Greenside", "Finn Rough",
  "Gus Hazard", "Hal Birdie", "Ian Eagle", "Jack Albatross", "Kai Caddie", "Leo Putter",
  "Max Driver", "Ned Wedge", "Oz Slice", "Pat Hook", "Quin Chip", "Ray Mulligan",
  "Sam Tee", "Tom Cup", "Uri Flag", "Vic Pin", "Walt Course", "Xan Par",
  "Yuri Stroke", "Zed Fringe", "Abe Sand", "Bo Lie", "Cal Draw", "Dex Fade",
  "Eddie Bogey", "Fox Dogleg", "Gil Rake", "Hugo Yardage", "Ivo Scratch", "Jay Handicap",
];

/** Small deterministic random generator, so a tournament always plays out the same way. */
function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (((h ^= h >>> 16) >>> 0) / 4294967296);
  };
}

type SimGolfer = { id: string; name: string; skill: number; rounds: number[] };

/** The full 4-round script for every golfer, cut applied after round 2. Lower is better. */
function script(eventId: string): SimGolfer[] {
  const golfers = NAMES.map((name, i) => {
    const id = `sim-g${String(i + 1).padStart(2, "0")}`;
    const r = rng(`${eventId}:${id}`);
    const skill = (r() - 0.5) * 6; // negative = stronger
    const rounds = Array.from({ length: ROUNDS }, () => Math.round(skill + (r() - 0.5) * 8));
    return { id, name, skill, rounds };
  });
  // The weakest 30% after two rounds miss the cut and don't play rounds 3 and 4.
  const byTwoRounds = [...golfers].sort(
    (a, b) => a.rounds[0] + a.rounds[1] - (b.rounds[0] + b.rounds[1]),
  );
  const keep = Math.ceil(golfers.length * 0.7);
  const cut = new Set(byTwoRounds.slice(keep).map((g) => g.id));
  return golfers.map((g) => (cut.has(g.id) ? { ...g, rounds: g.rounds.slice(0, 2) } : g));
}

/** The field, strongest first, so "Ranked" order means something. */
export function getSimField() {
  return [...script(SIM_EVENT_ID)]
    .sort((a, b) => a.skill - b.skill)
    .map((g, i) => ({ id: g.id, name: g.name, rank: i + 1 }));
}

/** Round scores that exist at `now`: one round per day since the start, all final. */
export function getSimScores(
  event: { id: string; startDate: Date; endDate: Date },
  now = Date.now(),
): EventScores {
  const played = Math.max(0, Math.min(ROUNDS, Math.floor((now - event.startDate.getTime()) / DAY_MS) + 1));
  const rounds = new Map<string, (RoundScore | null)[]>();
  for (const g of script(event.id)) {
    rounds.set(
      g.id,
      Array.from({ length: ROUNDS }, (_, d) =>
        d < played && d < g.rounds.length ? { toPar: g.rounds[d], thru: null } : null,
      ),
    );
  }
  return { complete: now >= event.endDate.getTime(), rounds };
}

/** The calendar entry offered in the new-game form: starts in 3 days, runs 4. */
export function getSimScheduleEvent(now = Date.now()) {
  const start = Math.ceil((now + 3 * DAY_MS) / 3_600_000) * 3_600_000;
  return {
    id: SIM_EVENT_ID,
    name: SIM_EVENT_NAME,
    startDate: new Date(start).toISOString(),
    endDate: new Date(start + ROUNDS * DAY_MS).toISOString(),
  };
}
