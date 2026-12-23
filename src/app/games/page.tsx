import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { getCollections } from "@/lib/db/collections";
import { matchStatus, type MatchStatus } from "@/lib/rooms/matchStatus";
import { formatMoney, ordinal } from "@/lib/format";
import { LocalTime } from "@/components/LocalTime";
import { settleGame } from "@/lib/scoring/settle";
import { isDraftComplete } from "@/lib/games/stage";

const SECTIONS: { status: MatchStatus; title: string; empty: string }[] = [
  { status: "present", title: "Current Games", empty: "No games are in progress." },
  { status: "future", title: "Upcoming Games", empty: "No upcoming games." },
  { status: "past", title: "Past Games", empty: "No completed games yet." },
];

async function GameList() {
  const { userId } = await auth();
  if (!userId) return null;

  const { leagues, games } = await getCollections();
  const mine = await Promise.all(
    (await games.find({ "participants.userId": userId }).sort({ draftAt: 1 }).toArray()).map((g) =>
      settleGame(g),
    ),
  );

  if (mine.length === 0) {
    return (
      <p className="text-zinc-600">You aren&apos;t in any games yet.</p>
    );
  }

  // League names for the games that belong to one.
  const leagueIds = mine.flatMap((g) => (g.leagueId ? [g.leagueId] : []));
  const leagueDocs = leagueIds.length
    ? await leagues.find({ _id: { $in: leagueIds } }, { projection: { name: 1 } }).toArray()
    : [];
  const leagueNames = new Map(leagueDocs.map((l) => [l._id.toHexString(), l.name]));

  const now = new Date();
  const grouped: Record<MatchStatus, typeof mine> = { future: [], present: [], past: [] };
  for (const game of mine) {
    grouped[matchStatus(game, now)].push(game);
  }
  // Present and upcoming read soonest-first; past reads most-recent-first.
  grouped.past.reverse();

  return (
    <div className="flex flex-col gap-8">
      {SECTIONS.map((section) => (
        <section key={section.status} className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          {grouped[section.status].length === 0 ? (
            <p className="text-zinc-500">{section.empty}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {grouped[section.status].map((game) => (
                <li key={game._id.toHexString()}>
                  <Link
                    href={`/games/${game._id.toHexString()}`}
                    className="block rounded-md border px-4 py-3 hover:bg-zinc-50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="font-medium">{game.name}</div>
                      <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                        {game.leagueId
                          ? (leagueNames.get(game.leagueId.toHexString()) ?? "League")
                          : "Standalone"}
                      </span>
                    </div>
                    <div className="text-sm text-zinc-600">
                      {game.tournamentName} ·{" "}
                      {game.status === "final" ? (
                        <span className="font-medium text-zinc-900">Complete</span>
                      ) : isDraftComplete(game) ? (
                        <span className="font-medium text-sky-700">Draft complete</span>
                      ) : (
                        <>
                          Draft <LocalTime iso={game.draftAt.toISOString()} />
                        </>
                      )}
                    </div>
                    <div className="text-sm text-zinc-500">
                      Buy-in {game.buyIn.amountCents === 0 ? "free" : formatMoney(game.buyIn.amountCents)} ·{" "}
                      {game.participants.length} {game.participants.length === 1 ? "player" : "players"}
                    </div>
                    {(() => {
                      const mine = game.results?.find((r) => r.userId === userId);
                      if (game.status !== "final" || !mine) return null;
                      const net = mine.prizeCents - game.buyIn.amountCents;
                      return (
                        <div className="mt-1 text-sm">
                          {ordinal(mine.place)} place ·{" "}
                          <span
                            className={`font-medium ${net > 0 ? "text-emerald-700" : net < 0 ? "text-red-700" : "text-zinc-600"}`}
                          >
                            {net === 0 ? "$0.00" : `${net > 0 ? "+" : "-"}${formatMoney(Math.abs(net))}`}
                          </span>
                        </div>
                      );
                    })()}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

export default function GamesPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 p-8">
      <h1 className="text-2xl font-semibold">Games</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading games...</p>}>
        <GameList />
      </Suspense>
    </main>
  );
}
