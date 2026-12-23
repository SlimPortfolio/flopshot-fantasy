"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { advanceSimGame, type SimStep } from "@/app/games/simActions";

const STEPS: { step: SimStep; label: string }[] = [
  { step: "day", label: "+1 day" },
  { step: "start", label: "Skip to tournament start" },
  { step: "end", label: "Skip to tournament end" },
];

/** Test tools: makes days pass for a fake-tournament game. Only shown to its host. */
export function SimControls({ gameId }: { gameId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(step: SimStep) {
    setError(null);
    startTransition(async () => {
      const result = await advanceSimGame(gameId, step);
      if (result?.error) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-dashed p-3 sm:p-5">
      <h2 className="text-lg font-semibold">Test tools</h2>
      <p className="text-sm text-zinc-600">
        This game uses a fake tournament. Move time forward to watch it play out. Rounds post one
        per day, and the game finishes and pays out when the tournament ends. Time can&apos;t go back.
      </p>
      <div className="flex flex-wrap gap-2">
        {STEPS.map(({ step, label }) => (
          <button
            key={step}
            type="button"
            disabled={pending}
            onClick={() => run(step)}
            className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
          >
            {label}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
