import type { DraftOrder } from "@/models/types";

/** User id for every pick of the draft, in the order the picks happen. */
export function pickSequence(order: string[], rounds: number, draftOrder: DraftOrder) {
  const sequence: string[] = [];
  for (let round = 0; round < rounds; round++) {
    const reversed = draftOrder === "snake" && round % 2 === 1;
    sequence.push(...(reversed ? [...order].reverse() : order));
  }
  return sequence;
}
