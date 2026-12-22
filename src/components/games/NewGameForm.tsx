"use client";

import { useState } from "react";
import { createGame } from "@/app/games/actions";
import { ordinal } from "@/lib/format";

export type EventOption = { id: string; label: string };
export type LeagueOption = { id: string; name: string };

const PRESETS = {
  "winner-takes-all": { label: "Winner takes all", percents: [100] },
  "top-two": { label: "Top two (70 / 30)", percents: [70, 30] },
  "top-three": { label: "Top three (60 / 30 / 10)", percents: [60, 30, 10] },
  custom: { label: "Custom", percents: [50, 30, 20] },
} as const;
type PresetKey = keyof typeof PRESETS;

// text-base (16px) stops iOS Safari from zooming the page when a field is focused.
const inputClass = "min-w-0 rounded-md border px-3 py-2.5 text-base";
const sectionClass = "flex flex-col gap-3 rounded-lg border p-3 sm:gap-4 sm:p-5";
// A whole-row tap target for radio choices instead of a tiny dot with a text label.
const optionClass =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 has-[:checked]:border-black has-[:checked]:bg-zinc-50";
const radioClass = "size-5 shrink-0 accent-black";

export function NewGameForm({
  events,
  leagues,
  defaultLeagueId,
}: {
  events: EventOption[];
  leagues: LeagueOption[];
  defaultLeagueId?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [scoringMode, setScoringMode] = useState("worst-day");
  const [preset, setPreset] = useState<PresetKey>("winner-takes-all");
  // Kept as strings so a half-typed number doesn't get rewritten under the cursor.
  const [customPercents, setCustomPercents] = useState<string[]>(
    PRESETS.custom.percents.map(String),
  );

  const percents: number[] =
    preset === "custom"
      ? customPercents.map((p) => Number(p))
      : [...PRESETS[preset].percents];
  const total = percents.reduce((sum, p) => sum + (Number.isFinite(p) ? p : 0), 0);
  const prizeValid =
    percents.length > 0 &&
    percents.every((p) => Number.isFinite(p) && p > 0) &&
    Math.abs(total - 100) < 0.005;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!prizeValid) {
      setError("Prize percentages must add up to exactly 100%.");
      return;
    }

    const form = new FormData(event.currentTarget);
    // The draft time is entered in the viewer's local timezone. Convert it to
    // an absolute UTC instant here so the server doesn't guess the timezone.
    const draftDate = new Date(String(form.get("draftAt") ?? ""));
    if (Number.isNaN(draftDate.getTime())) {
      setError("Enter a valid draft time.");
      return;
    }
    form.set("draftAt", draftDate.toISOString());
    form.set("payouts", JSON.stringify(percents));

    setPending(true);
    // On success the action redirects to the new game's page.
    const result = await createGame(form);
    if (result?.error) {
      setError(result.error);
      setPending(false);
    }
  }

  if (events.length === 0) {
    return (
      <p className="text-zinc-600">
        No upcoming PGA Tour events are available right now. Check back once the
        next schedule is published.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full min-w-0 max-w-2xl flex-col gap-3 sm:gap-6">
      <section className={sectionClass}>
        <h2 className="text-lg font-semibold">Tournament</h2>
        <label className="flex flex-col gap-1">
          <span className="font-medium">PGA Tour event</span>
          <select name="tournamentId" required className={inputClass}>
            <option value="">Choose an event</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">
            Game name <span className="font-normal text-zinc-500">(optional)</span>
          </span>
          <input
            name="name"
            maxLength={60}
            placeholder="Defaults to the event name"
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">
            League <span className="font-normal text-zinc-500">(optional)</span>
          </span>
          <select name="leagueId" defaultValue={defaultLeagueId ?? ""} className={inputClass}>
            <option value="">No league (standalone game)</option>
            {leagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <span className="text-sm text-zinc-500">
            A game in a league is limited to that league&apos;s members. Only leagues you host are listed.
          </span>
        </label>
      </section>

      <section className={sectionClass}>
        <h2 className="text-lg font-semibold">Draft</h2>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Draft time (your local time)</span>
          <input name="draftAt" type="datetime-local" required className={inputClass} />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-medium">Draft order</legend>
          <label className={optionClass}>
            <input type="radio" name="draftOrder" value="snake" defaultChecked className={radioClass} />
            <span>
              Snake
              <span className="block text-sm text-zinc-500">Order reverses every round</span>
            </span>
          </label>
          <label className={optionClass}>
            <input type="radio" name="draftOrder" value="straight" className={radioClass} />
            <span>
              Straight
              <span className="block text-sm text-zinc-500">Same order every round</span>
            </span>
          </label>
        </fieldset>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Pick timer</span>
          <select name="pickTimer" defaultValue="90" className={inputClass}>
            <option value="none">No timer</option>
            <option value="30">30 seconds</option>
            <option value="60">60 seconds</option>
            <option value="90">90 seconds</option>
            <option value="120">2 minutes</option>
            <option value="300">5 minutes</option>
          </select>
        </label>
      </section>

      <section className={sectionClass}>
        <h2 className="text-lg font-semibold">Scoring</h2>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-medium">Score for days a golfer doesn&apos;t play</legend>
          <label className={optionClass}>
            <input
              type="radio"
              name="scoringMode"
              value="worst-day"
              checked={scoringMode === "worst-day"}
              onChange={() => setScoringMode("worst-day")}
              className={radioClass}
            />
            Match the worst score posted that day
          </label>
          <label className={optionClass}>
            <input
              type="radio"
              name="scoringMode"
              value="fixed-penalty"
              checked={scoringMode === "fixed-penalty"}
              onChange={() => setScoringMode("fixed-penalty")}
              className={radioClass}
            />
            Fixed penalty per missed day
          </label>
          {scoringMode === "fixed-penalty" && (
            <input
              name="penaltyStrokes"
              type="number"
              inputMode="numeric"
              min={0}
              max={200}
              step={1}
              required
              placeholder="Penalty strokes"
              aria-label="Penalty strokes per missed day"
              className={inputClass}
            />
          )}
        </fieldset>
      </section>

      <section className={sectionClass}>
        <h2 className="text-lg font-semibold">Buy-in and prizes</h2>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Buy-in per player (USD)</span>
          <div className="flex items-center gap-2">
            <span className="text-zinc-500">$</span>
            <input
              name="buyIn"
              type="number"
              min={0}
              max={10000}
              step="0.01"
              inputMode="decimal"
              defaultValue="0"
              className={`w-full max-w-40 ${inputClass}`}
            />
          </div>
          <span className="text-sm text-zinc-500">
            Use 0 for a free game. Flopshot records the buy-in and payouts but never
            collects or sends money, so players settle up themselves.
          </span>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-medium">Prize distribution</span>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PresetKey)}
            className={inputClass}
          >
            {(Object.keys(PRESETS) as PresetKey[]).map((key) => (
              <option key={key} value={key}>
                {PRESETS[key].label}
              </option>
            ))}
          </select>
        </label>

        {preset === "custom" ? (
          <div className="flex flex-col gap-2">
            {customPercents.map((value, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-10 shrink-0 text-sm text-zinc-600">{ordinal(i + 1)}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="0.01"
                  value={value}
                  onChange={(e) =>
                    setCustomPercents((prev) =>
                      prev.map((p, idx) => (idx === i ? e.target.value : p)),
                    )
                  }
                  className={`w-24 sm:w-28 ${inputClass}`}
                  aria-label={`${ordinal(i + 1)} place percent`}
                />
                <span className="text-zinc-500">%</span>
                {customPercents.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setCustomPercents((prev) => prev.filter((_, idx) => idx !== i))
                    }
                    aria-label={`Remove ${ordinal(i + 1)} place`}
                    className="ml-auto min-h-11 rounded-md border px-3 text-sm text-zinc-600 hover:bg-zinc-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            {customPercents.length < 10 && (
              <button
                type="button"
                onClick={() => setCustomPercents((prev) => [...prev, ""])}
                className="min-h-11 w-fit rounded-md border px-3 text-sm font-medium hover:bg-zinc-50"
              >
                + Add a place
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-zinc-600">
            {percents.map((p, i) => `${ordinal(i + 1)} ${p}%`).join(" · ")}
          </p>
        )}
        <p className={`text-sm ${prizeValid ? "text-zinc-500" : "text-red-600"}`}>
          Total: {Math.round(total * 100) / 100}% {prizeValid ? "" : "(must be 100%)"}
        </p>
      </section>

      {/* Pinned to the bottom of the screen so the button never scrolls out of reach. */}
      <div className="sticky bottom-0 z-10 -mx-2 flex flex-col gap-2 border-t bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:border-0 sm:p-0">
        {error && (
          <p role="alert" className="text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-black px-4 py-3.5 text-base font-medium text-white disabled:opacity-50"
        >
          {pending ? "Creating..." : "Create game"}
        </button>
      </div>
    </form>
  );
}
