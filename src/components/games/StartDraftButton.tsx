"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startDraft } from "@/app/games/actions";

/** Host-only button that moves a game from pre-draft into the draft. */
export function StartDraftButton({ gameId, playerCount }: { gameId: string; playerCount: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Starting is one-way and locks the player list, so confirm first.
    if (!window.confirm(`Start the draft with ${playerCount} players? This can't be undone.`)) return;
    setPending(true);
    setError(null);
    const result = await startDraft(new FormData(event.currentTarget));
    if (result?.error) {
      setError(result.error);
      setPending(false);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="gameId" value={gameId} />
      {error && <p className="text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-black px-4 py-2.5 font-medium text-white disabled:opacity-50 sm:w-fit"
      >
        {pending ? "Starting..." : "Start draft"}
      </button>
    </form>
  );
}
