import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";

/** The signed-in user for a server action. Throws if nobody is signed in. */
export async function requireUser() {
  const { userId } = await auth();
  if (!userId) {
    throw new Error("You must be signed in.");
  }
  const user = await currentUser();
  const displayName =
    user?.fullName?.trim() || user?.username?.trim() || "Player";
  return { userId, displayName };
}
