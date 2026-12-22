import { formatMoney } from "@/lib/format";
import { formatToPar, ROUNDS, type TeamTable } from "@/lib/scoring/teamTable";

export type TeamView = {
  userId: string;
  displayName: string;
  isBot: boolean;
  /** Final place and prize money. Only set once the game is final. */
  place: number | null;
  prizeCents: number | null;
  table: TeamTable;
};

const MEDALS = ["🥇", "🥈", "🥉"];
const DAYS = Array.from({ length: ROUNDS }, (_, i) => `R${i + 1}`);

function TeamTableView({ table }: { table: TeamTable }) {
  const { rows, dayTotals, teamTotal } = table;
  return (
    <div className="overflow-x-auto border-t">
      <table className="w-full text-sm">
        <thead className="bg-zinc-50 text-zinc-600">
          <tr>
            <th scope="col" className="px-2 py-2 text-left font-medium sm:px-3">
              Golfer
            </th>
            {DAYS.map((d) => (
              <th key={d} scope="col" className="px-1.5 py-2 text-right font-medium sm:px-3">
                {d}
              </th>
            ))}
            <th scope="col" className="px-2 py-2 text-right font-medium sm:px-3">
              Total
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row.golferId}>
              <th scope="row" className="max-w-0 px-2 py-2.5 text-left font-normal sm:px-3">
                <span className="block truncate">{row.name}</span>
              </th>
              {row.days.map((cell, d) => (
                <td
                  key={d}
                  title={cell.filled ? "Didn't play: scored by the game's missed-day rule" : undefined}
                  className={`px-1.5 py-2.5 text-right tabular-nums sm:px-3 ${
                    cell.filled ? "italic text-zinc-500" : ""
                  }`}
                >
                  {formatToPar(cell.toPar)}
                  {cell.filled && "*"}
                  {cell.thru !== null && (
                    <span className="block text-[10px] leading-none text-zinc-400">thru {cell.thru}</span>
                  )}
                </td>
              ))}
              <td className="px-2 py-2.5 text-right font-medium tabular-nums sm:px-3">
                {formatToPar(row.total)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 bg-zinc-50 font-semibold">
          <tr>
            <th scope="row" className="px-2 py-2.5 text-left sm:px-3">
              Day total
            </th>
            {dayTotals.map((t, d) => (
              <td key={d} className="px-1.5 py-2.5 text-right tabular-nums sm:px-3">
                {formatToPar(t)}
              </td>
            ))}
            <td className="px-2 py-2.5 text-right text-base tabular-nums sm:px-3">
              {formatToPar(teamTotal)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/**
 * Every team and its total, best score first. Each row is an accordion that opens
 * to that team's golfers, day by day. The viewer's own team starts open.
 */
export function TeamDetails({
  teams,
  initialUserId,
  scoresAvailable,
}: {
  teams: TeamView[];
  initialUserId: string;
  scoresAvailable: boolean;
}) {
  if (teams.length === 0) return <p className="text-sm text-zinc-500">No teams yet.</p>;

  const isFinal = teams.some((t) => t.place !== null);

  // Lowest total leads; teams with no score yet go last in their original order.
  // Once the game is final the saved places decide, so ties and prizes match exactly.
  const ranked = [...teams].sort((a, b) => {
    if (isFinal) return (a.place ?? Infinity) - (b.place ?? Infinity);
    const x = a.table.teamTotal;
    const y = b.table.teamTotal;
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return x - y;
  });
  const anyFilled = teams.some((t) => t.table.rows.some((r) => r.days.some((d) => d.filled)));
  const anyScore = teams.some((t) => t.table.teamTotal !== null);

  return (
    <div className="flex flex-col gap-3">
      {!scoresAvailable && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Scores couldn&apos;t be loaded from ESPN right now. Try again in a minute.
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {ranked.map((team, i) => (
          <li key={team.userId}>
            <details
              open={team.userId === initialUserId}
              className="group overflow-hidden rounded-lg border bg-white"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-3 select-none hover:bg-zinc-50 [&::-webkit-details-marker]:hidden">
                <span className="w-6 shrink-0 text-sm tabular-nums text-zinc-400">
                  {isFinal
                    ? (MEDALS[(team.place ?? 99) - 1] ?? team.place)
                    : anyScore && team.table.teamTotal !== null
                      ? i + 1
                      : ""}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">
                  {team.displayName}
                  {team.isBot && <span className="ml-2 text-sm font-normal text-zinc-500">(bot)</span>}
                  {team.userId === initialUserId && (
                    <span className="ml-2 rounded-full bg-black px-2 py-0.5 align-middle text-xs font-medium text-white">
                      You
                    </span>
                  )}
                </span>
                {!!team.prizeCents && (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                    {formatMoney(team.prizeCents)}
                  </span>
                )}
                <span className="shrink-0 text-lg font-semibold tabular-nums">
                  {formatToPar(team.table.teamTotal)}
                </span>
                <span
                  aria-hidden
                  className="shrink-0 text-zinc-400 transition-transform group-open:rotate-180"
                >
                  ▾
                </span>
              </summary>
              <TeamTableView table={team.table} />
            </details>
          </li>
        ))}
      </ul>

      <p className="text-xs text-zinc-500">
        {isFinal && "Final results. "}Scores are strokes relative to par; lower is better.
        {anyFilled && " * = didn't play that day, scored by this game's missed-day rule."}
      </p>
    </div>
  );
}
