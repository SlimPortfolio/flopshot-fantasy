import { formatMoney } from "@/lib/format";
import type { Transfer } from "@/lib/scoring/settlements";

type Person = { userId: string; displayName: string; isBot: boolean };

/**
 * The money side of a finished game. Leads with what the viewer personally owes
 * or is owed, then lists every payment so the group can see it all adds up.
 */
export function PayoutCard({
  transfers,
  people,
  viewerId,
}: {
  transfers: Transfer[];
  people: Person[];
  viewerId: string;
}) {
  const names = new Map(people.map((p) => [p.userId, p.displayName + (p.isBot ? " (bot)" : "")]));
  const nameOf = (id: string) => names.get(id) ?? "Unknown player";

  const iOwe = transfers.filter((t) => t.fromUserId === viewerId);
  const owedToMe = transfers.filter((t) => t.toUserId === viewerId);
  const totalOwed = iOwe.reduce((sum, t) => sum + t.cents, 0);
  const totalDue = owedToMe.reduce((sum, t) => sum + t.cents, 0);

  const tone = totalOwed > 0 ? "owe" : totalDue > 0 ? "due" : "even";
  const toneClass = {
    owe: "border-amber-300 bg-amber-50",
    due: "border-emerald-300 bg-emerald-50",
    even: "bg-white",
  }[tone];

  return (
    <section aria-label="Payouts" className={`flex flex-col gap-3 rounded-xl border p-3 sm:p-5 ${toneClass}`}>
      {tone === "owe" && (
        <>
          <div>
            <p className="text-sm text-zinc-600">You owe</p>
            <p className="text-3xl font-semibold tabular-nums">{formatMoney(totalOwed)}</p>
          </div>
          <ul className="divide-y rounded-lg border bg-white">
            {iOwe.map((t) => (
              <li key={t.toUserId} className="flex items-center justify-between gap-3 px-3 py-3">
                <span className="min-w-0 truncate">
                  Pay <span className="font-semibold">{nameOf(t.toUserId)}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatMoney(t.cents)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {tone === "due" && (
        <>
          <div>
            <p className="text-sm text-zinc-600">You&apos;re owed</p>
            <p className="text-3xl font-semibold tabular-nums text-emerald-800">{formatMoney(totalDue)}</p>
          </div>
          <ul className="divide-y rounded-lg border bg-white">
            {owedToMe.map((t) => (
              <li key={t.fromUserId} className="flex items-center justify-between gap-3 px-3 py-3">
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{nameOf(t.fromUserId)}</span> pays you
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatMoney(t.cents)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {tone === "even" && (
        <p className="font-medium">
          {transfers.length === 0 ? "No payments are needed for this game." : "You're all square. You don't owe anything and no one owes you."}
        </p>
      )}

      {transfers.length > 0 && (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
            All payments ({transfers.length})
            <span aria-hidden className="text-zinc-400 transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <ul className="divide-y rounded-lg border bg-white text-sm">
            {transfers.map((t) => (
              <li key={`${t.fromUserId}-${t.toUserId}`} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="min-w-0 truncate">
                  {nameOf(t.fromUserId)} → {nameOf(t.toUserId)}
                </span>
                <span className="shrink-0 tabular-nums">{formatMoney(t.cents)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="text-xs text-zinc-500">
        Flopshot only tracks these amounts. It doesn&apos;t collect or send money, so settle up with each other directly.
      </p>
    </section>
  );
}
