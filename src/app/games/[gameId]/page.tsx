import Link from "next/link";
import { BackLink } from "@/components/BackLink";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ObjectId } from "mongodb";
import type { GameDoc } from "@/models/types";
import { getCollections } from "@/lib/db/collections";
import { formatMoney, ordinal } from "@/lib/format";
import { LocalTime } from "@/components/LocalTime";
import { JoinGameForm } from "@/components/games/JoinGameForm";
import { StartDraftButton } from "@/components/games/StartDraftButton";
import { AddBotsForm } from "@/components/games/AddBotsForm";
import { allowBots, testToolsEnabled } from "@/lib/espn/schedule";
import { isSimEvent } from "@/lib/sim/tournament";
import { SimControls } from "@/components/games/SimControls";
import { isDraftComplete, isGameHost, STAGE_LABELS, MIN_DRAFT_PLAYERS } from "@/lib/games/stage";
import { Tabs } from "@/components/Tabs";
import { TeamDetails, type TeamView } from "@/components/games/TeamDetails";
import { getEventVenue } from "@/lib/espn/venue";
import { getEventScores, type EventScores } from "@/lib/espn/scores";
import { settleGame } from "@/lib/scoring/settle";
import { PayoutCard } from "@/components/games/PayoutCard";
import { computeTransfers } from "@/lib/scoring/settlements";
import { buildTeamTable } from "@/lib/scoring/teamTable";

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
  const found = await games.findOne({ _id: new ObjectId(gameId) });
  if (!found) notFound();
  let game: GameDoc = found;

  const league = game.leagueId
    ? await leagues.findOne({ _id: game.leagueId }, { projection: { name: 1, members: 1 } })
    : null;

  const isParticipant = game.participants.some((p) => p.userId === userId);
  const isLeagueMember = !!league?.members.some((m) => m.userId === userId);
  // Everyone else gets the same 404 as a missing game, so ids can't be probed.
  if (!isParticipant && !isLeagueMember) notFound();

  const isHost = isGameHost(game, league, userId);
  // Where the event is played. Purely informational, so a failed lookup just hides it.
  const venue = await getEventVenue(game.tournamentId).catch(() => null);
  const draftDone = isDraftComplete(game);

  // Once the draft is done, build every team's day-by-day table from ESPN's round scores.
  let scores: EventScores | null = null;
  let teams: TeamView[] = [];
  if (draftDone && game.draft) {
    try {
      scores = await getEventScores({
        id: game.tournamentId,
        startDate: game.startDate,
        endDate: game.endDate,
      });
    } catch {
      scores = null; // ESPN unreachable: show the rosters with blank scores.
    }
    // If the event just finished, lock in the standings and prizes now.
    if (scores) game = await settleGame(game, scores);
    const draft = game.draft!;
    const results = new Map((game.results ?? []).map((r) => [r.userId, r]));
    const golferNames = new Map(draft.pool.map((g) => [g.id, g.name]));
    teams = game.participants.map((p) => ({
      userId: p.userId,
      displayName: p.displayName,
      isBot: !!p.isBot,
      place: results.get(p.userId)?.place ?? null,
      prizeCents: results.get(p.userId)?.prizeCents ?? null,
      table: buildTeamTable(
        draft.picks
          .filter((pick) => pick.userId === p.userId)
          .map((pick) => ({ id: pick.golferId, name: golferNames.get(pick.golferId) ?? "Unknown golfer" })),
        scores,
        game.missedDayScoring,
      ),
    }));
  }
  const { buyIn, payouts, participants } = game;
  const pool = buyIn.amountCents * participants.length;

  const detailsPanel = (
    <div className="flex flex-col gap-3 sm:gap-6">
      {draftDone && game.draft && (
          <section className="flex flex-col gap-2 rounded-lg border p-3 sm:p-5">
            <h2 className="text-lg font-semibold">Draft complete</h2>
            <p className="text-zinc-600">
              {game.status === "final"
                ? "Rosters were set and the tournament is finished."
                : "Rosters are set and the tournament stage has begun."}
            </p>
            <Link
              href={`/games/${game._id.toHexString()}/draft`}
              className="rounded-md border px-4 py-3 text-center font-medium hover:bg-zinc-50 sm:w-fit sm:py-2"
            >
              View draft results
            </Link>
          </section>
      )}
      <section className="flex flex-col gap-3 rounded-lg border p-3 sm:gap-4 sm:p-5">
        <h2 className="text-lg font-semibold">Tournament</h2>
        <dl className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <Detail label="PGA Tour event">{game.tournamentName}</Detail>
          <Detail label="Dates">
            <LocalTime iso={game.startDate.toISOString()} dateOnly /> to{" "}
            <LocalTime iso={game.endDate.toISOString()} dateOnly />
          </Detail>
          {venue && (
            <Detail label="Location">
              {venue.course}
              {venue.location && <span className="block text-sm font-normal text-zinc-500">{venue.location}</span>}
            </Detail>
          )}
        </dl>
      </section>

      <section className="flex flex-col gap-3 rounded-lg border p-3 sm:gap-4 sm:p-5">
        <h2 className="text-lg font-semibold">Draft and scoring</h2>
        <dl className="grid gap-3 sm:grid-cols-2 sm:gap-4">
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

      <section className="flex flex-col gap-3 rounded-lg border p-3 sm:gap-4 sm:p-5">
        <h2 className="text-lg font-semibold">Buy-in and prizes</h2>
        <dl className="grid grid-cols-3 gap-2 sm:gap-4">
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

      <section className="flex flex-col gap-2 rounded-lg border p-3 sm:p-5">
        <h2 className="text-lg font-semibold">Players ({participants.length})</h2>
        <ul className="divide-y">
          {participants.map((p) => (
            <li key={p.userId} className="py-2 first:pt-0 last:pb-0">
              {p.displayName}
              {p.isBot && <span className="ml-2 text-sm text-zinc-500">(bot)</span>}
              {p.userId === game.createdBy && (
                <span className="ml-2 text-sm text-zinc-500">(creator)</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-3 px-2 py-3 sm:gap-6 sm:p-8">
      <div>
        <BackLink fallbackHref="/games" />
        <h1 className="mt-1 break-words text-xl font-semibold sm:mt-2 sm:text-2xl">{game.name}</h1>
        <p className="flex flex-col text-zinc-600 sm:block">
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
          <span className="hidden sm:inline">{" · "}</span>
          <span>
            Join code: <span className="font-mono font-semibold">{game.code}</span>
          </span>
        </p>
        <div className="mt-2 flex flex-col gap-0.5 text-sm text-zinc-700">
          <p className="font-medium">{game.tournamentName}</p>
          <p>
            <span aria-hidden>📅 </span>
            <LocalTime iso={game.startDate.toISOString()} dateOnly /> –{" "}
            <LocalTime iso={game.endDate.toISOString()} dateOnly />
          </p>
          {venue && (
            <p>
              <span aria-hidden>📍 </span>
              {venue.course}
              {venue.location && <span className="text-zinc-500"> · {venue.location}</span>}
            </p>
          )}
        </div>
        <span className="mt-2 inline-block rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
          Stage: {STAGE_LABELS[game.status]}
        </span>
      </div>

      {game.status === "final" && game.results && game.buyIn.amountCents > 0 && (
        <PayoutCard
          viewerId={userId}
          transfers={computeTransfers(game.results, game.buyIn.amountCents)}
          people={game.participants.map((p) => ({
            userId: p.userId,
            displayName: p.displayName,
            isBot: !!p.isBot,
          }))}
        />
      )}

      {testToolsEnabled() && isHost && isSimEvent(game.tournamentId) && (
        <SimControls gameId={game._id.toHexString()} />
      )}

      {game.status === "scheduled" && isHost && (
        <section className="flex flex-col gap-3 rounded-lg border p-3 sm:p-5">
          <h2 className="text-lg font-semibold">Ready to draft?</h2>
          {allowBots() && <AddBotsForm gameId={game._id.toHexString()} />}
          {participants.length < MIN_DRAFT_PLAYERS ? (
            <p className="text-zinc-600">
              At least {MIN_DRAFT_PLAYERS} players need to join before you can start the draft.
            </p>
          ) : (
            <>
              <p className="text-zinc-600">
                Starting the draft moves the game out of pre-draft. You have {participants.length} players.
              </p>
              <StartDraftButton gameId={game._id.toHexString()} playerCount={participants.length} />
            </>
          )}
        </section>
      )}

      {game.status === "drafting" && (
        <section className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 sm:p-5">
          <h2 className="text-lg font-semibold">The draft is underway</h2>
          {isParticipant && (
            <Link
              href={`/games/${game._id.toHexString()}/draft`}
              className="mt-2 block rounded-md bg-black px-4 py-3 text-center font-medium text-white sm:inline-block sm:py-2.5"
            >
              Enter draft room
            </Link>
          )}
        </section>
      )}


      {!isParticipant && game.status === "scheduled" && (
        <section className="flex flex-col gap-3 rounded-lg border p-3 sm:p-5">
          <p className="text-zinc-700">You&apos;re in this game&apos;s league but haven&apos;t joined it yet.</p>
          <JoinGameForm code={game.code} />
        </section>
      )}

      {draftDone && game.draft ? (
        <Tabs
          label="Game sections"
          tabs={[
            {
              id: "matchup",
              label: "Matchup",
              content: (
                <TeamDetails
                  teams={teams}
                  initialUserId={isParticipant ? userId : (teams[0]?.userId ?? "")}
                  scoresAvailable={scores !== null}
                />
              ),
            },
            { id: "details", label: "Details", content: detailsPanel },
          ]}
        />
      ) : (
        detailsPanel
      )}
    </main>
  );
}

export default function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  return (
    <Suspense fallback={<p className="p-4 text-zinc-500 sm:p-8">Loading game...</p>}>
      <GameDetail params={params} />
    </Suspense>
  );
}
