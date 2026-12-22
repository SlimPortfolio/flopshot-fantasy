import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { getCollections } from "@/lib/db/collections";
import { getSelectableSchedule } from "@/lib/espn/schedule";
import { NewGameForm } from "@/components/games/NewGameForm";

async function NewGame({
  searchParams,
}: {
  searchParams: Promise<{ league?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) return null;

  const { leagues } = await getCollections();
  const hosted = await leagues
    .find(
      { members: { $elemMatch: { userId, role: "host" } } },
      { projection: { name: 1 } },
    )
    .sort({ createdAt: -1 })
    .toArray();

  const schedule = await getSelectableSchedule();
  const events = schedule.map((e) => ({
    id: e.id,
    // Pinned to UTC so the label is identical on the server and in the browser.
    label: `${e.name} (${new Date(e.startDate).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    })})`,
  }));

  const { league } = await searchParams;
  const defaultLeagueId = hosted.some((l) => l._id.toHexString() === league) ? league : undefined;

  return (
    <NewGameForm
      events={events}
      leagues={hosted.map((l) => ({ id: l._id.toHexString(), name: l.name }))}
      defaultLeagueId={defaultLeagueId}
    />
  );
}

export default function NewGamePage({
  searchParams,
}: {
  searchParams: Promise<{ league?: string }>;
}) {
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-3 px-2 pt-3 sm:gap-6 sm:p-8">
      <h1 className="text-xl font-semibold sm:text-2xl">New game</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading...</p>}>
        <NewGame searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
