import "server-only";
import type { ObjectId } from "mongodb";
import { getCollections } from "@/lib/db/collections";
import { getEventField } from "@/lib/espn/field";
import { getRecentForm } from "@/lib/espn/form";
import { isSimEvent } from "@/lib/sim/tournament";
import { compareByLastName } from "./nameSort";
import { pickSequence } from "./order";
import type { DraftSnapshot } from "./types";
import type { DraftGolfer, DraftPick, DraftState, GameDoc } from "@/models/types";

/** Golfers each player drafts. */
export const DEFAULT_ROSTER_SIZE = 5;

/** How long a bot "thinks" after the previous pick, so a practice draft is watchable. */
export const BOT_PICK_DELAY_MS = 1500;

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Snapshot the tournament field and randomize the pick order. */
export async function buildDraft(
  game: GameDoc,
): Promise<{ draft: DraftState } | { error: string }> {
  let pool: DraftGolfer[];
  try {
    pool = await getEventField({
      id: game.tournamentId,
      startDate: game.startDate,
      endDate: game.endDate,
    });
  } catch {
    return { error: "Couldn't load the tournament field from ESPN. Please try again." };
  }
  // Rank the field by recent results from before the event. If that lookup fails
  // the draft still works: the board just stays alphabetical.
  try {
    // The fake tournament's field is already in strength order.
    if (isSimEvent(game.tournamentId)) throw new Error("sim");
    const form = await getRecentForm(game.startDate);
    pool = pool
      .sort((a, b) => {
        const fa = form.get(a.id);
        const fb = form.get(b.id);
        if (fa === undefined || fb === undefined) {
          return fa === fb ? compareByLastName(a, b) : fa === undefined ? 1 : -1;
        }
        return fa - fb || compareByLastName(a, b);
      })
      .map((g, i) => ({ ...g, rank: i + 1 }));
  } catch {
    // Keep the alphabetical pool.
  }
  const players = game.participants.length;
  if (pool.length < players) {
    return {
      error:
        pool.length === 0
          ? "ESPN hasn't published the field for this tournament yet."
          : `The field has only ${pool.length} golfers, not enough for ${players} players.`,
    };
  }
  return {
    draft: {
      pool,
      order: shuffle(game.participants.map((p) => p.userId)),
      rounds: Math.min(DEFAULT_ROSTER_SIZE, Math.floor(pool.length / players)),
      picks: [],
      pickDeadline: game.pickTimerSeconds
        ? new Date(Date.now() + game.pickTimerSeconds * 1000)
        : null,
    },
  };
}

export function toSnapshot(game: GameDoc): DraftSnapshot {
  return {
    status: game.status,
    picks: (game.draft?.picks ?? []).map((p) => ({
      pickNumber: p.pickNumber,
      userId: p.userId,
      golferId: p.golferId,
      auto: p.auto,
    })),
    deadline: game.draft?.pickDeadline?.toISOString() ?? null,
    serverNow: new Date().toISOString(),
  };
}

export function availableGolfers(draft: DraftState) {
  const taken = new Set(draft.picks.map((p) => p.golferId));
  return draft.pool.filter((g) => !taken.has(g.id));
}

/** Who is up and which overall pick it is, or null once every pick is made. */
export function onTheClock(game: GameDoc) {
  const draft = game.draft;
  if (!draft) return null;
  const sequence = pickSequence(draft.order, draft.rounds, game.draftOrder);
  const index = draft.picks.length;
  if (index >= sequence.length) return null;
  return { userId: sequence[index], index, total: sequence.length };
}

/**
 * Record one pick. The `$size` filter means it only lands if nobody else picked
 * since `game` was read, so two requests can never both take the same slot.
 */
export async function commitPick(
  game: GameDoc,
  userId: string,
  golferId: string,
  auto: boolean,
): Promise<boolean> {
  const draft = game.draft;
  const clock = onTheClock(game);
  if (!draft || !clock) return false;

  const now = new Date();
  const isLast = clock.index + 1 === clock.total;
  const pick: DraftPick = {
    pickNumber: clock.index + 1,
    userId,
    golferId,
    pickedAt: now,
    auto,
  };

  const { games } = await getCollections();
  const result = await games.updateOne(
    { _id: game._id, status: "drafting", "draft.picks": { $size: clock.index } },
    {
      $push: { "draft.picks": pick },
      $set: {
        "draft.pickDeadline":
          isLast || !game.pickTimerSeconds
            ? null
            : new Date(now.getTime() + game.pickTimerSeconds * 1000),
        // Finishing the draft moves the game on to the tournament stage.
        ...(isLast ? { status: "live" as const } : {}),
      },
    },
  );
  return result.modifiedCount === 1;
}

/** Bots favor the top of the board but not always the very best, so drafts vary. */
function botChoice(available: DraftGolfer[]) {
  const window = Math.min(6, available.length);
  return available[Math.floor(Math.random() ** 2 * window)];
}

/**
 * Make at most one server-driven pick if one is due: a bot whose short delay has
 * passed, or any player whose pick clock ran out. There is no background worker,
 * so this runs whenever someone in the room polls. Returns the latest game.
 */
export async function advanceDraft(gameId: ObjectId): Promise<GameDoc | null> {
  const { games } = await getCollections();
  const game = await games.findOne({ _id: gameId });
  if (!game || game.status !== "drafting" || !game.draft) return game;

  const clock = onTheClock(game);
  if (!clock) return game;

  const player = game.participants.find((p) => p.userId === clock.userId);
  const now = Date.now();
  const lastPickAt = (
    game.draft.picks.at(-1)?.pickedAt ?? game.draftStartedAt ?? new Date(now)
  ).getTime();

  const clockExpired = !!game.draft.pickDeadline && now > game.draft.pickDeadline.getTime();
  const botReady = !!player?.isBot && now - lastPickAt >= BOT_PICK_DELAY_MS;
  if (!clockExpired && !botReady) return game;

  const available = availableGolfers(game.draft);
  if (available.length === 0) return game;
  const choice = player?.isBot ? botChoice(available) : available[0];

  // If another request got there first the pick simply doesn't land; either way re-read.
  await commitPick(game, clock.userId, choice.id, !player?.isBot);
  return games.findOne({ _id: gameId });
}
