export default function LeaderboardPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">Leaderboard</h1>
      <div className="rounded-lg border border-dashed px-6 py-12 text-center">
        <p className="text-zinc-600">No scores yet.</p>
        <p className="mt-1 text-sm text-zinc-500">
          Rankings will appear here once games have been drafted and scored.
        </p>
      </div>
    </main>
  );
}
