import { JoinGameForm } from "@/components/games/JoinGameForm";

export default function JoinGamePage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">Join a game</h1>
      <p className="text-zinc-600">Enter the code the game&apos;s creator shared with you.</p>
      <JoinGameForm />
    </main>
  );
}
