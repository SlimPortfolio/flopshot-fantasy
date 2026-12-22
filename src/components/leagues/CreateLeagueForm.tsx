"use client";

import { useState } from "react";
import { createLeague } from "@/app/leagues/actions";

export function CreateLeagueForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    // On success the action redirects to the new league's page.
    const result = await createLeague(new FormData(event.currentTarget));
    if (result?.error) {
      setError(result.error);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-md flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium">League name</span>
        <input
          name="name"
          required
          maxLength={60}
          placeholder="Saturday Crew"
          className="rounded-md border px-3 py-2"
        />
      </label>
      {error && <p className="text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-black px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {pending ? "Creating..." : "Create league"}
      </button>
    </form>
  );
}
