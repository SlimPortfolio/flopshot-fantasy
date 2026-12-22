import type { GameResult } from "@/models/types";

export type Transfer = {
  fromUserId: string;
  toUserId: string;
  cents: number;
};

/**
 * Who pays whom once a game is scored. Everyone put in the buy-in and winners
 * take prizes, so a player's net is prize minus buy-in. Players who are down pay
 * players who are up, matching the largest amounts first so there are few payments.
 * Anything left over from cent rounding in the prizes is ignored.
 */
export function computeTransfers(results: GameResult[], buyInCents: number): Transfer[] {
  if (buyInCents <= 0) return [];

  const nets = results.map((r) => ({
    userId: r.userId,
    name: r.displayName,
    net: r.prizeCents - buyInCents,
  }));
  const byAmount = (a: { net: number; name: string }, b: { net: number; name: string }) =>
    Math.abs(b.net) - Math.abs(a.net) || a.name.localeCompare(b.name);
  const owed = nets.filter((n) => n.net > 0).sort(byAmount);
  const owing = nets.filter((n) => n.net < 0).sort(byAmount);

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < owing.length && j < owed.length) {
    const cents = Math.min(-owing[i].net, owed[j].net);
    transfers.push({ fromUserId: owing[i].userId, toUserId: owed[j].userId, cents });
    owing[i].net += cents;
    owed[j].net -= cents;
    if (owing[i].net === 0) i++;
    if (owed[j].net === 0) j++;
  }
  return transfers;
}
