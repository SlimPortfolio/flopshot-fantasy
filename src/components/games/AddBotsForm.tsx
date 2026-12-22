"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addBots } from "@/app/games/actions";

/** Development-only control for filling a game with practice players. */
export function AddBotsForm({ gameId }: { gameId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await addBots(new FormData(event.currentTarget));
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="gameId" value={gameId} />
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          Practice bots
          <input
            type="number"
            name="count"
            min={1}
            max={10}
            defaultValue={3}
            className="w-16 rounded-md border px-2 py-1.5"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
        >
          {pending ? "Adding..." : "Add bots"}
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
