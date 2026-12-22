import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ObjectId } from "mongodb";
import { getCollections } from "@/lib/db/collections";
import { toSnapshot } from "@/lib/draft/engine";
import { DraftRoom } from "@/components/games/DraftRoom";

async function DraftRoomLoader({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const { userId } = await auth();
  if (!userId || !ObjectId.isValid(gameId)) notFound();

  const { leagues, games } = await getCollections();
  const game = await games.findOne({ _id: new ObjectId(gameId) });
  if (!game) notFound();

  const isParticipant = game.participants.some((p) => p.userId === userId);
  const isLeagueMember = game.leagueId
    ? !!(await leagues.findOne(
        { _id: game.leagueId, "members.userId": userId },
        { projection: { _id: 1 } },
      ))
    : false;
  // Same 404 as a missing game, so ids can't be probed.
  if (!isParticipant && !isLeagueMember) notFound();

  // No draft yet: send people back to the game page, where the host can start it.
  if (!game.draft) redirect(`/games/${gameId}`);

  return (
    <DraftRoom
      setup={{
        gameId,
        gameName: game.name,
        pool: game.draft.pool,
        order: game.draft.order,
        rounds: game.draft.rounds,
        draftOrder: game.draftOrder,
        pickTimerSeconds: game.pickTimerSeconds,
        participants: game.participants.map((p) => ({
          userId: p.userId,
          displayName: p.displayName,
          isBot: !!p.isBot,
        })),
        me: userId,
        usesFinishedResults: game.endDate < new Date(),
      }}
      initial={toSnapshot(game)}
    />
  );
}

export default function DraftRoomPage({ params }: { params: Promise<{ gameId: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-zinc-500">Loading draft room...</p>}>
      <DraftRoomLoader params={params} />
    </Suspense>
  );
}
