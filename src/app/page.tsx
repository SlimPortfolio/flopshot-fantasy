import Link from "next/link";
import { SignInButton, SignUpButton, Show } from "@clerk/nextjs";
import { auth, currentUser } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { getCollections } from "@/lib/db/collections";
import { matchStatus } from "@/lib/rooms/matchStatus";
import { settleGame } from "@/lib/scoring/settle";
import { formatMoney, ordinal } from "@/lib/format";
import { GameCard } from "@/components/games/GameCard";

/** Signed amount, e.g. "+$12.00" / "-$5.00" / "$0.00". */
function formatNet(cents: number) {
  if (cents === 0) return formatMoney(0);
  return `${cents > 0 ? "+" : "-"}${formatMoney(Math.abs(cents))}`;
}

const netColor = (cents: number) =>
  cents > 0 ? "text-emerald-700" : cents < 0 ? "text-red-700" : "text-zinc-600";

async function Dashboard() {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await currentUser();
  const name = user?.firstName?.trim() || user?.fullName?.trim() || user?.username?.trim() || "Player";

  const { leagues, games } = await getCollections();
  const mine = await Promise.all(
    (await games.find({ "participants.userId": userId }).sort({ draftAt: 1 }).toArray()).map((g) =>
      settleGame(g),
    ),
  );

  // League names for the games that belong to one.
  const leagueIds = mine.flatMap((g) => (g.leagueId ? [g.leagueId] : []));
  const leagueDocs = leagueIds.length
    ? await leagues.find({ _id: { $in: leagueIds } }, { projection: { name: 1 } }).toArray()
    : [];
  const leagueNames = new Map(leagueDocs.map((l) => [l._id.toHexString(), l.name]));

  const now = new Date();
  const current = mine.filter((g) => matchStatus(g, now) === "present");

  // Scored games only: they are the ones with a place and prize money.
  const past = mine
    .filter((g) => g.status === "final")
    .flatMap((game) => {
      const result = game.results?.find((r) => r.userId === userId);
      if (!result) return [];
      return [{ game, result, net: result.prizeCents - game.buyIn.amountCents }];
    })
    .sort((a, b) => b.game.endDate.getTime() - a.game.endDate.getTime());

  const placeCount = (place: number) => past.filter((p) => p.result.place === place).length;
  const totalNet = past.reduce((sum, p) => sum + p.net, 0);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 p-6 sm:p-8">
      <h1 className="text-4xl font-bold">Welcome {name}</h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Current Games</h2>
        {current.length === 0 ? (
          <p className="text-zinc-500">No games in progress.</p>
        ) : (
          <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
            {current.map((game) => (
              <li key={game._id.toHexString()} className="flex">
                <GameCard game={game} status="present" />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Trophy Room</h2>
        <div className="grid grid-cols-3 gap-3">
          {[
            { medal: "🥇", place: 1 },
            { medal: "🥈", place: 2 },
            { medal: "🥉", place: 3 },
          ].map(({ medal, place }) => (
            <div key={place} className="rounded-lg border p-4 text-center">
              <div className="text-3xl">{medal}</div>
              <div className="mt-1 text-3xl font-bold tabular-nums">{placeCount(place)}</div>
              <div className="text-sm text-zinc-500">{ordinal(place)} place</div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">P&amp;L</h2>
        <div className="rounded-lg border p-4">
          <div className="text-sm text-zinc-500">Total profit / loss</div>
          <div className={`text-3xl font-bold tabular-nums ${netColor(totalNet)}`}>
            {formatNet(totalNet)}
          </div>
        </div>
        {past.length === 0 ? (
          <p className="text-zinc-500">No completed games yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-zinc-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Game</th>
                  <th className="px-3 py-2 font-medium">League</th>
                  <th className="px-3 py-2 font-medium">Place</th>
                  <th className="px-3 py-2 text-right font-medium">Buy-in</th>
                  <th className="px-3 py-2 text-right font-medium">Won</th>
                  <th className="px-3 py-2 text-right font-medium">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {past.map(({ game, result, net }) => (
                  <tr key={game._id.toHexString()} className="relative hover:bg-zinc-50">
                    <td className="px-3 py-2">
                      {/* The ::after stretches the link over the whole row, so the row is clickable. */}
                      <Link
                        href={`/games/${game._id.toHexString()}`}
                        className="after:absolute after:inset-0 hover:underline"
                      >
                        <span className="font-medium">{game.name}</span>
                        {game.name !== game.tournamentName && (
                          <span className="text-zinc-500"> · {game.tournamentName}</span>
                        )}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-zinc-600">
                      {game.leagueId
                        ? (leagueNames.get(game.leagueId.toHexString()) ?? "League")
                        : "Standalone"}
                    </td>
                    <td className="px-3 py-2">
                      {ordinal(result.place)} of {game.participants.length}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(game.buyIn.amountCents)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(result.prizeCents)}
                    </td>
                    <td className={`px-3 py-2 text-right font-medium tabular-nums ${netColor(net)}`}>
                      {formatNet(net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense>
      <Show when="signed-out">
        <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
          <h1 className="text-4xl font-bold">Flopshot Fantasy</h1>
          <p className="text-zinc-600">Fantasy golf drafts for your group.</p>
          <div className="flex gap-3">
            <SignInButton mode="modal">
              <button className="rounded-md border px-4 py-2 font-medium">Sign in</button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button className="rounded-md bg-black px-4 py-2 font-medium text-white">
                Create an account
              </button>
            </SignUpButton>
          </div>
        </main>
      </Show>
      <Show when="signed-in">
        <Suspense fallback={<p className="p-8 text-zinc-500">Loading...</p>}>
          <Dashboard />
        </Suspense>
      </Show>
    </Suspense>
  );
}
