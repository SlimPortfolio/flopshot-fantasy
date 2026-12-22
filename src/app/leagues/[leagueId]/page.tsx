import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { ObjectId } from "mongodb";
import { getCollections } from "@/lib/db/collections";
import { matchStatus, type MatchStatus } from "@/lib/rooms/matchStatus";
import { GameCard } from "@/components/games/GameCard";
import { MembersPanel } from "@/components/leagues/MembersPanel";
import { settleGame } from "@/lib/scoring/settle";
import { Tabs } from "@/components/Tabs";
import { LeaderboardTable, type LeaderboardRow } from "@/components/leagues/LeaderboardTable";

// Order the user asked for: current games first, then future, then past.
const SECTIONS: { status: MatchStatus; title: string; empty: string }[] = [
  { status: "present", title: "Current games", empty: "No games in progress." },
  { status: "future", title: "Future games", empty: "No upcoming games." },
  { status: "past", title: "Past games", empty: "No finished games yet." },
];

/** Clerk profile photos for the given users. Falls back to no photos if Clerk is unreachable. */
async function getAvatarUrls(userIds: string[]) {
  try {
    const client = await clerkClient();
    const { data } = await client.users.getUserList({
      userId: userIds,
      limit: Math.min(userIds.length, 500),
    });
    return new Map(data.map((u) => [u.id, u.imageUrl]));
  } catch {
    return new Map<string, string>();
  }
}

async function LeagueDashboard({ params }: { params: Promise<{ leagueId: string }> }) {
  const { leagueId } = await params;
  const { userId } = await auth();
  if (!userId || !ObjectId.isValid(leagueId)) notFound();

  const { leagues, games } = await getCollections();
  const _id = new ObjectId(leagueId);
  const league = await leagues.findOne({ _id });
  // Non-members get the same 404 as a missing league, so ids can't be probed.
  if (!league || !league.members.some((m) => m.userId === userId)) notFound();

  const isHost = league.members.some((m) => m.userId === userId && m.role === "host");
  // Games whose event is over may just need their final standings saved.
  const leagueGames = await Promise.all(
    (await games.find({ leagueId: _id }).toArray()).map((g) => settleGame(g)),
  );

  const now = new Date();
  const grouped: Record<MatchStatus, typeof leagueGames> = { present: [], past: [], future: [] };
  for (const game of leagueGames) {
    grouped[matchStatus(game, now)].push(game);
  }
  // Soonest first for current and future; most recently finished first for past.
  grouped.present.sort((a, b) => a.draftAt.getTime() - b.draftAt.getTime());
  grouped.future.sort((a, b) => a.draftAt.getTime() - b.draftAt.getTime());
  grouped.past.sort((a, b) => b.endDate.getTime() - a.endDate.getTime());

  const avatars = await getAvatarUrls(league.members.map((m) => m.userId));
  const members = league.members.map((m) => ({
    userId: m.userId,
    displayName: m.displayName,
    isHost: m.role === "host",
    imageUrl: avatars.get(m.userId) ?? null,
  }));

  // Podium counts and prize money, from every game in the league that has results.
  const stats = new Map<string, LeaderboardRow>(
    members.map((m) => [
      m.userId,
      {
        userId: m.userId,
        displayName: m.displayName,
        imageUrl: m.imageUrl,
        firsts: 0,
        seconds: 0,
        thirds: 0,
        prizeCents: 0,
      },
    ]),
  );
  for (const game of leagueGames) {
    for (const result of game.results ?? []) {
      const row = stats.get(result.userId); // Skips people who have since left the league.
      if (!row) continue;
      if (result.place === 1) row.firsts++;
      else if (result.place === 2) row.seconds++;
      else if (result.place === 3) row.thirds++;
      row.prizeCents += result.prizeCents;
    }
  }
  const leaderboardRows = [...stats.values()];

  const gamesPanel = (
    <div className="flex flex-col gap-4">
      {SECTIONS.map((section) => (
        <section key={section.status} className="flex flex-col gap-1.5">
          <h2 className="text-base font-semibold">{section.title}</h2>
          {grouped[section.status].length === 0 ? (
            <p className="text-sm text-zinc-500">{section.empty}</p>
          ) : (
            <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1">
              {grouped[section.status].map((game) => (
                <li key={game._id.toHexString()} className="flex">
                  <GameCard game={game} status={section.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-3 px-2 py-3 sm:gap-4 sm:px-6 sm:py-4">
      <div>
        <Link href="/leagues" className="text-sm text-zinc-500 hover:underline">
          ← All leagues
        </Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{league.name}</h1>
            <p className="text-zinc-600">
              Join code: <span className="font-mono font-semibold">{league.code}</span>
            </p>
          </div>
          <MembersPanel members={members} />
        </div>
      </div>

      {isHost && (
        <div>
          <Link
            href={`/games/new?league=${leagueId}`}
            className="inline-block rounded-md bg-black px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            + Create game
          </Link>
        </div>
      )}

      <Tabs
        label="League sections"
        tabs={[
          { id: "games", label: "Games", content: gamesPanel },
          {
            id: "leaderboard",
            label: "Leaderboard",
            content: <LeaderboardTable rows={leaderboardRows} />,
          },
        ]}
      />
    </main>
  );
}

export default function LeaguePage({ params }: { params: Promise<{ leagueId: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-zinc-500">Loading league...</p>}>
      <LeagueDashboard params={params} />
    </Suspense>
  );
}
