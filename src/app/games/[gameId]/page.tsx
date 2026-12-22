import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ObjectId } from "mongodb";
import { getCollections } from "@/lib/db/collections";
import { formatMoney, ordinal } from "@/lib/format";
import { LocalTime } from "@/components/LocalTime";
import { JoinGameForm } from "@/components/games/JoinGameForm";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

async function GameDetail({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const { userId } = await auth();
  if (!userId || !ObjectId.isValid(gameId)) notFound();

  const { leagues, games } = await getCollections();
  const game = await games.findOne({ _id: new ObjectId(gameId) });
  if (!game) notFound();

  const league = game.leagueId
    ? await leagues.findOne({ _id: game.leagueId }, { projection: { name: 1, members: 1 } })
    : null;

  const isParticipant = game.participants.some((p) => p.userId === userId);
  const isLeagueMember = !!league?.members.some((m) => m.userId === userId);
  // Everyone else gets the same 404 as a missing game, so ids can't be probed.
  if (!isParticipant && !isLeagueMember) notFound();

  const { buyIn, payouts, participants } = game;
  const pool = buyIn.amountCents * participants.length;

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 p-8">
      <div>
        <Link href="/games" className="text-sm text-zinc-500 hover:underline">
          ← All games
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{game.name}</h1>
        <p className="text-zinc-600">
          {league ? (
            <>
              League:{" "}
              <Link href={`/leagues/${game.leagueId!.toHexString()}`} className="underline">
                {league.name}
              </Link>
            </>
          ) : (
            "Standalone game"
          )}
          {" · "}Join code: <span className="font-mono font-semibold">{game.code}</span>
        </p>
      </div>

      {!isParticipant && (
        <section className="flex flex-col gap-3 rounded-lg border p-5">
          <p className="text-zinc-700">You&apos;re in this game&apos;s league but haven&apos;t joined it yet.</p>
          <JoinGameForm code={game.code} />
        </section>
      )}

      <section className="flex flex-col gap-4 rounded-lg border p-5">
        <h2 className="text-lg font-semibold">Tournament</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="PGA Tour event">{game.tournamentName}</Detail>
          <Detail label="Dates">
            <LocalTime iso={game.startDate.toISOString()} dateOnly /> to{" "}
            <LocalTime iso={game.endDate.toISOString()} dateOnly />
          </Detail>
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-lg border p-5">
        <h2 className="text-lg font-semibold">Draft and scoring</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Draft time">
            <LocalTime iso={game.draftAt.toISOString()} />
          </Detail>
          <Detail label="Draft order">{game.draftOrder === "snake" ? "Snake" : "Straight"}</Detail>
          <Detail label="Pick timer">
            {game.pickTimerSeconds ? `${game.pickTimerSeconds} seconds` : "No timer"}
          </Detail>
          <Detail label="Days a golfer doesn't play">
            {game.missedDayScoring.mode === "worst-day"
              ? "Score matches the worst posted that day"
              : `Fixed penalty of ${game.missedDayScoring.penaltyStrokes} strokes per day`}
          </Detail>
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-lg border p-5">
        <h2 className="text-lg font-semibold">Buy-in and prizes</h2>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Detail label="Buy-in per player">
            {buyIn.amountCents === 0 ? "Free" : formatMoney(buyIn.amountCents)}
          </Detail>
          <Detail label="Players">{participants.length}</Detail>
          <Detail label="Prize pool">{formatMoney(pool)}</Detail>
        </dl>
        <table className="w-full text-left text-sm">
          <thead className="text-zinc-500">
            <tr>
              <th className="py-1 font-normal">Place</th>
              <th className="py-1 font-normal">Share</th>
              <th className="py-1 text-right font-normal">Payout</th>
            </tr>
          </thead>
          <tbody>
            {payouts.map((p) => (
              <tr key={p.place} className="border-t">
                <td className="py-2">{ordinal(p.place)}</td>
                <td className="py-2">{p.percent}%</td>
                <td className="py-2 text-right font-medium">
                  {formatMoney(Math.round((pool * p.percent) / 100))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm text-zinc-500">
          The pool grows as players join. Flopshot only tracks these amounts. It doesn&apos;t collect or pay out money.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Players ({participants.length})</h2>
        <ul className="flex flex-col gap-1">
          {participants.map((p) => (
            <li key={p.userId}>
              {p.displayName}
              {p.userId === game.createdBy && (
                <span className="ml-2 text-sm text-zinc-500">(creator)</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-zinc-500">Loading game...</p>}>
      <GameDetail params={params} />
    </Suspense>
  );
}
