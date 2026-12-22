"use client";

import { useState } from "react";
import { joinLeague } from "@/app/leagues/actions";

export function JoinLeagueForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await joinLeague(new FormData(event.currentTarget));
    if (result?.error) {
      setError(result.error);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-md flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium">League code</span>
        <input
          name="code"
          required
          maxLength={10}
          autoCapitalize="characters"
          placeholder="ABC123"
          className="rounded-md border px-3 py-2 uppercase"
        />
      </label>
      {error && <p className="text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-black px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {pending ? "Joining..." : "Join league"}
      </button>
    </form>
  );
}
