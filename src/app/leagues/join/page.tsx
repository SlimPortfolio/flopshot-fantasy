import { JoinLeagueForm } from "@/components/leagues/JoinLeagueForm";

export default function JoinLeaguePage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">Join a league</h1>
      <p className="text-zinc-600">Enter the code the league host shared with you.</p>
      <JoinLeagueForm />
    </main>
  );
}
