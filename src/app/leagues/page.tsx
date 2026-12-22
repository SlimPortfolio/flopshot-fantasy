import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { getCollections } from "@/lib/db/collections";

const MAX_MEMBER_CHIPS = 10;

async function MyLeagues() {
  const { userId } = await auth();
  if (!userId) return null;

  const { leagues, games } = await getCollections();
  const mine = await leagues
    .find({ "members.userId": userId })
    .sort({ createdAt: -1 })
    .toArray();

  if (mine.length === 0) {
    return (
      <div className="rounded-lg border border-dashed px-6 py-12 text-center">
        <p className="text-zinc-600">You aren&apos;t in any leagues yet.</p>
        <p className="mt-1 text-sm text-zinc-500">Create one or join with a code.</p>
      </div>
    );
  }

  // A match counts as played once its tournament has ended. One query covers every league.
  const playedGames = await games
    .find(
      { leagueId: { $in: mine.map((l) => l._id) }, endDate: { $lt: new Date() } },
      { projection: { leagueId: 1 } },
    )
    .toArray();
  const played = new Map<string, number>();
  for (const game of playedGames) {
    if (!game.leagueId) continue;
    const key = game.leagueId.toHexString();
    played.set(key, (played.get(key) ?? 0) + 1);
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {mine.map((league) => {
        const id = league._id.toHexString();
        const shown = league.members.slice(0, MAX_MEMBER_CHIPS);
        const extra = league.members.length - shown.length;
        return (
          <li key={id}>
            <Link
              href={`/leagues/${id}`}
              className="flex h-full flex-col gap-4 rounded-xl border bg-white p-5 shadow-sm transition hover:border-black hover:shadow-md"
            >
              <h2 className="text-lg font-semibold leading-tight">{league.name}</h2>

              <ul className="flex flex-wrap gap-1.5" aria-label="Members">
                {shown.map((m) => (
                  <li
                    key={m.userId}
                    className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700"
                  >
                    {m.displayName}
                  </li>
                ))}
                {extra > 0 && (
                  <li className="rounded-full bg-black px-2.5 py-1 text-xs font-medium text-white">
                    + {extra} more
                  </li>
                )}
              </ul>

              <div className="mt-auto border-t pt-3 text-sm text-zinc-600">
                Matches played:{" "}
                <span className="font-semibold text-black">{played.get(id) ?? 0}</span>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function LeaguesPage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Leagues</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/leagues/join" className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-zinc-50">
            Join a league
          </Link>
          <Link href="/leagues/new" className="rounded-md bg-black px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800">
            Create a league
          </Link>
        </div>
      </div>
      <Suspense fallback={<p className="text-zinc-500">Loading leagues...</p>}>
        <MyLeagues />
      </Suspense>
    </main>
  );
}
