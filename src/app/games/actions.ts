"use server";

import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCollections } from "@/lib/db/collections";
import { requireUser } from "@/lib/auth/requireUser";
import { generateCode, isDuplicateKeyError } from "@/lib/codes";
import { allowBots, allowPastEvents, getSelectableSchedule } from "@/lib/espn/schedule";
import { isGameHost, MIN_DRAFT_PLAYERS } from "@/lib/games/stage";
import { buildDraft } from "@/lib/draft/engine";
import type { DraftOrder, PrizePayout, ScoringMode } from "@/models/types";

type ActionResult = { error: string } | undefined;

const MAX_BUY_IN_CENTS = 1_000_000; // $10,000
const MAX_PAYOUT_PLACES = 10;

export async function createGame(formData: FormData): Promise<ActionResult> {
  const { userId, displayName } = await requireUser();
  const { leagues, games } = await getCollections();

  // Tournament: look it up on the server so the client can't submit a made-up event.
  const tournamentId = String(formData.get("tournamentId") ?? "");
  const event = (await getSelectableSchedule()).find((e) => e.id === tournamentId);
  if (!event) {
    return { error: "Pick a PGA Tour event." };
  }

  const name = String(formData.get("name") ?? "").trim() || event.name;
  if (name.length > 60) {
    return { error: "Game name must be 60 characters or fewer." };
  }

  // League is optional. When given, the user must host it.
  let leagueId: ObjectId | null = null;
  const leagueRaw = String(formData.get("leagueId") ?? "");
  if (leagueRaw) {
    if (!ObjectId.isValid(leagueRaw)) {
      return { error: "League not found." };
    }
    const league = await leagues.findOne(
      {
        _id: new ObjectId(leagueRaw),
        members: { $elemMatch: { userId, role: "host" } },
      },
      { projection: { _id: 1 } },
    );
    if (!league) {
      return { error: "You can only attach a game to a league you host." };
    }
    leagueId = league._id;
  }

  const draftAt = new Date(String(formData.get("draftAt") ?? ""));
  if (Number.isNaN(draftAt.getTime())) {
    return { error: "Enter a valid draft time." };
  }
  if (!allowPastEvents() && draftAt.getTime() >= Date.parse(event.startDate)) {
    return { error: "The draft must happen before the event starts." };
  }

  const draftOrder = String(formData.get("draftOrder")) as DraftOrder;
  if (draftOrder !== "snake" && draftOrder !== "straight") {
    return { error: "Choose a draft order." };
  }

  const timerRaw = String(formData.get("pickTimer") ?? "90");
  let pickTimerSeconds: number | null = null;
  if (timerRaw !== "none") {
    pickTimerSeconds = Number(timerRaw);
    if (
      !Number.isInteger(pickTimerSeconds) ||
      pickTimerSeconds < 30 ||
      pickTimerSeconds > 600
    ) {
      return { error: "Pick timer must be between 30 seconds and 10 minutes, or off." };
    }
  }

  const mode = String(formData.get("scoringMode")) as ScoringMode;
  if (mode !== "worst-day" && mode !== "fixed-penalty") {
    return { error: "Choose a scoring option." };
  }
  let penaltyStrokes: number | null = null;
  if (mode === "fixed-penalty") {
    penaltyStrokes = Number(formData.get("penaltyStrokes"));
    if (
      !Number.isInteger(penaltyStrokes) ||
      penaltyStrokes < 0 ||
      penaltyStrokes > 200
    ) {
      return { error: "Penalty must be a whole number from 0 to 200." };
    }
  }

  // Buy-in: dollars with up to two decimals, stored as integer cents.
  const buyInRaw = String(formData.get("buyIn") ?? "").trim() || "0";
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(buyInRaw)) {
    return { error: "Buy-in must be a dollar amount like 20 or 20.50." };
  }
  const amountCents = Math.round(Number(buyInRaw) * 100);
  if (amountCents > MAX_BUY_IN_CENTS) {
    return { error: "Buy-in can be at most $10,000." };
  }

  // Prize distribution: a list of percentages by place that must total 100.
  let rawPercents: unknown;
  try {
    rawPercents = JSON.parse(String(formData.get("payouts") ?? "[]"));
  } catch {
    return { error: "Prize distribution is invalid." };
  }
  if (
    !Array.isArray(rawPercents) ||
    rawPercents.length < 1 ||
    rawPercents.length > MAX_PAYOUT_PLACES ||
    !rawPercents.every(
      (p) => typeof p === "number" && Number.isFinite(p) && p > 0 && p <= 100,
    )
  ) {
    return { error: "Add between 1 and 10 prize places, each above 0%." };
  }
  const percents = (rawPercents as number[]).map((p) => Math.round(p * 100) / 100);
  // Compare in hundredths of a percent so 33.33 + 33.33 + 33.34 sums exactly.
  const totalHundredths = percents.reduce((sum, p) => sum + Math.round(p * 100), 0);
  if (totalHundredths !== 10000) {
    return { error: "Prize percentages must add up to exactly 100%." };
  }
  const payouts: PrizePayout[] = percents.map((percent, i) => ({
    place: i + 1,
    percent,
  }));

  // Codes are random, so a collision is rare. Retry a few times on the unique index.
  let gameId: ObjectId | null = null;
  for (let attempt = 0; attempt < 5 && !gameId; attempt++) {
    const _id = new ObjectId();
    try {
      await games.insertOne({
        _id,
        code: generateCode(),
        name,
        tournamentId: event.id,
        tournamentName: event.name,
        startDate: new Date(event.startDate),
        endDate: new Date(event.endDate),
        leagueId,
        createdBy: userId,
        createdAt: new Date(),
        participants: [{ userId, displayName, joinedAt: new Date() }],
        draftAt,
        draftOrder,
        pickTimerSeconds,
        missedDayScoring: { mode, penaltyStrokes },
        buyIn: { amountCents, currency: "USD" },
        payouts,
        status: "scheduled",
      });
      gameId = _id;
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
  }
  if (!gameId) {
    return { error: "Could not create the game. Please try again." };
  }
  redirect(`/games/${gameId.toHexString()}`);
}

export async function joinGame(formData: FormData): Promise<ActionResult> {
  const { userId, displayName } = await requireUser();

  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!code) {
    return { error: "Enter a game code." };
  }

  const { leagues, games } = await getCollections();
  const game = await games.findOne(
    { code },
    { projection: { participants: 1, leagueId: 1, status: 1 } },
  );
  if (!game) {
    return { error: "No game found with that code." };
  }

  // The player list is locked once the draft begins. Existing players can still re-open the page.
  if (game.status !== "scheduled" && !game.participants.some((p) => p.userId === userId)) {
    return { error: "This game's draft has already started, so it's closed to new players." };
  }

  // A game attached to a league is only open to that league's members.
  if (game.leagueId) {
    const isMember = await leagues.findOne(
      { _id: game.leagueId, "members.userId": userId },
      { projection: { _id: 1 } },
    );
    if (!isMember) {
      return { error: "This game is limited to members of its league." };
    }
  }

  if (!game.participants.some((p) => p.userId === userId)) {
    // The userId filter makes a double-submit a no-op instead of a duplicate player.
    await games.updateOne(
      { _id: game._id, "participants.userId": { $ne: userId } },
      { $push: { participants: { userId, displayName, joinedAt: new Date() } } },
    );
  }
  redirect(`/games/${game._id.toHexString()}`);
}

/** Host-only: move a game from pre-draft into the draft stage. */
export async function startDraft(formData: FormData): Promise<ActionResult> {
  const { userId } = await requireUser();

  const gameIdRaw = String(formData.get("gameId") ?? "");
  if (!ObjectId.isValid(gameIdRaw)) {
    return { error: "Game not found." };
  }

  const { leagues, games } = await getCollections();
  const game = await games.findOne({ _id: new ObjectId(gameIdRaw) });
  if (!game) {
    return { error: "Game not found." };
  }

  const league = game.leagueId
    ? await leagues.findOne({ _id: game.leagueId }, { projection: { members: 1 } })
    : null;
  if (!isGameHost(game, league, userId)) {
    return { error: "Only the host can start the draft." };
  }
  if (game.status !== "scheduled") {
    return { error: "The draft has already been started." };
  }
  if (game.participants.length < MIN_DRAFT_PLAYERS) {
    return { error: `At least ${MIN_DRAFT_PLAYERS} players must join before the draft can start.` };
  }

  // Snapshot the tournament field and pick order as the draft begins.
  const built = await buildDraft(game);
  if ("error" in built) {
    return { error: built.error };
  }

  // The status filter makes a double-click or a second host a no-op. Players are
  // matched too, so someone joining mid-click can't be left out of the order.
  const result = await games.updateOne(
    { _id: game._id, status: "scheduled", participants: { $size: game.participants.length } },
    { $set: { status: "drafting", draftStartedAt: new Date(), draft: built.draft } },
  );
  if (result.modifiedCount === 0) {
    return { error: "The game changed while starting. Refresh and try again." };
  }

  revalidatePath(`/games/${game._id.toHexString()}`);
  if (game.leagueId) revalidatePath(`/leagues/${game.leagueId.toHexString()}`);
}

const BOT_NAMES = [
  "Birdie Bot",
  "Eagle Bot",
  "Bogey Bot",
  "Albatross Bot",
  "Mulligan Bot",
  "Divot Bot",
  "Caddie Bot",
  "Fairway Bot",
  "Gimme Bot",
  "Sandy Bot",
];

/**
 * Development only: fill a pre-draft game with practice players that pick for
 * themselves. Gated on the same switch as past events, so it can't run in production.
 */
export async function addBots(formData: FormData): Promise<ActionResult> {
  const { userId } = await requireUser();
  if (!allowBots()) {
    return { error: "Practice bots are only available in development or with test tools on." };
  }

  const gameIdRaw = String(formData.get("gameId") ?? "");
  const count = Number(formData.get("count"));
  if (!ObjectId.isValid(gameIdRaw)) {
    return { error: "Game not found." };
  }
  if (!Number.isInteger(count) || count < 1 || count > 10) {
    return { error: "Add between 1 and 10 bots." };
  }

  const { leagues, games } = await getCollections();
  const game = await games.findOne({ _id: new ObjectId(gameIdRaw) });
  if (!game) {
    return { error: "Game not found." };
  }
  const league = game.leagueId
    ? await leagues.findOne({ _id: game.leagueId }, { projection: { members: 1 } })
    : null;
  if (!isGameHost(game, league, userId)) {
    return { error: "Only the host can add bots." };
  }
  if (game.status !== "scheduled") {
    return { error: "Bots can only be added before the draft starts." };
  }

  const existingBots = game.participants.filter((p) => p.isBot).length;
  const bots = Array.from({ length: count }, (_, i) => {
    const n = existingBots + i;
    const round = Math.floor(n / BOT_NAMES.length);
    return {
      userId: `bot:${new ObjectId().toHexString()}`,
      displayName: BOT_NAMES[n % BOT_NAMES.length] + (round > 0 ? ` ${round + 1}` : ""),
      joinedAt: new Date(),
      isBot: true,
    };
  });

  await games.updateOne(
    { _id: game._id, status: "scheduled" },
    { $push: { participants: { $each: bots } } },
  );
  revalidatePath(`/games/${game._id.toHexString()}`);
}
