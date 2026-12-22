import Link from "next/link";
import type { GameDoc } from "@/models/types";
import type { MatchStatus } from "@/lib/rooms/matchStatus";
import { LocalTime } from "@/components/LocalTime";
import { isDraftComplete } from "@/lib/games/stage";

const STATUS: Record<MatchStatus, { label: string; className: string }> = {
  future: { label: "Not yet started", className: "bg-zinc-100 text-zinc-700" },
  present: { label: "In Progress", className: "bg-emerald-100 text-emerald-800" },
  past: { label: "Finished", className: "bg-black text-white" },
};

// Shown instead of the date-based label once every pick is made, even if that
// happens before the scheduled draft time. A scored game still reads "Finished".
const DRAFT_COMPLETE = { label: "Draft complete", className: "bg-sky-100 text-sky-800" };

const MEDALS = ["🥇", "🥈", "🥉"];

/** One horizontal card on the league dashboard. */
export function GameCard({ game, status }: { game: GameDoc; status: MatchStatus }) {
  const draftComplete = isDraftComplete(game) && game.status !== "final";
  const { label, className } = draftComplete
    ? DRAFT_COMPLETE
    : game.status === "final"
      ? { label: "Complete", className: "bg-black text-white" }
      : STATUS[status];
  const topThree = game.results?.slice(0, 3) ?? [];

  return (
    <Link
      href={`/games/${game._id.toHexString()}`}
      className="flex h-full w-56 shrink-0 snap-start flex-col gap-1.5 rounded-lg border bg-white p-3 shadow-sm transition hover:border-black hover:shadow-md"
    >
      <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>
        {label}
      </span>

      <div>
        <h3 className="font-semibold leading-tight">{game.tournamentName}</h3>
        {game.name !== game.tournamentName && (
          <p className="text-sm text-zinc-500">{game.name}</p>
        )}
      </div>

      <div className="mt-auto pt-1 text-sm">
        {status === "past" ? (
          topThree.length > 0 ? (
            <ol className="flex flex-col gap-0.5">
              {topThree.map((r, i) => (
                <li key={r.userId} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    {MEDALS[i]} {r.displayName}
                  </span>
                  <span className="shrink-0 text-zinc-500">
                    {r.score > 0 ? `+${r.score}` : r.score === 0 ? "E" : r.score}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <span className="text-zinc-500">Results not available yet</span>
          )
        ) : draftComplete ? (
          <span className="text-zinc-600">Rosters are set</span>
        ) : (
          <span className="text-zinc-600">
            {status === "future" ? "Draft " : "Started "}
            <LocalTime iso={game.draftAt.toISOString()} />
          </span>
        )}
      </div>
    </Link>
  );
}
