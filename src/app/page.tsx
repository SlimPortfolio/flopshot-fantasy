import Link from "next/link";
import { SignInButton, SignUpButton, Show, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold">Flopshot Fantasy</h1>
      <p className="text-zinc-600">Fantasy golf drafts for your group.</p>
      <Suspense>
        <Show when="signed-out">
          <div className="flex gap-3">
            <SignInButton mode="modal">
              <button className="rounded-md border px-4 py-2 font-medium">Sign in</button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button className="rounded-md bg-black px-4 py-2 font-medium text-white">Sign up</button>
            </SignUpButton>
          </div>
        </Show>
        <Show when="signed-in">
          <div className="flex items-center gap-4">
            <Link href="/games/new" className="rounded-md bg-black px-4 py-2 font-medium text-white">
              + New Game
            </Link>
            <UserButton />
          </div>
        </Show>
      </Suspense>
    </main>
  );
}
