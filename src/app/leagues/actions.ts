"use server";

import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { getCollections } from "@/lib/db/collections";
import { requireUser } from "@/lib/auth/requireUser";
import { generateCode, isDuplicateKeyError } from "@/lib/codes";

type ActionResult = { error: string } | undefined;

export async function createLeague(formData: FormData): Promise<ActionResult> {
  const { userId, displayName } = await requireUser();

  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 60) {
    return { error: "League name must be 1 to 60 characters." };
  }

  const { leagues } = await getCollections();
  let leagueId: ObjectId | null = null;

  // Codes are random, so a collision is rare. Retry a few times on the unique index.
  for (let attempt = 0; attempt < 5 && !leagueId; attempt++) {
    const _id = new ObjectId();
    try {
      await leagues.insertOne({
        _id,
        name,
        code: generateCode(),
        createdBy: userId,
        createdAt: new Date(),
        members: [{ userId, displayName, role: "host", joinedAt: new Date() }],
      });
      leagueId = _id;
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
  }

  if (!leagueId) {
    return { error: "Could not create a league. Please try again." };
  }
  redirect(`/leagues/${leagueId.toHexString()}`);
}

export async function joinLeague(formData: FormData): Promise<ActionResult> {
  const { userId, displayName } = await requireUser();

  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!code) {
    return { error: "Enter a league code." };
  }

  const { leagues } = await getCollections();
  const league = await leagues.findOne({ code }, { projection: { members: 1 } });
  if (!league) {
    return { error: "No league found with that code." };
  }

  if (!league.members.some((m) => m.userId === userId)) {
    // The userId filter makes a double-submit a no-op instead of a duplicate member.
    await leagues.updateOne(
      { _id: league._id, "members.userId": { $ne: userId } },
      {
        $push: {
          members: { userId, displayName, role: "member", joinedAt: new Date() },
        },
      },
    );
  }
  redirect(`/leagues/${league._id.toHexString()}`);
}
