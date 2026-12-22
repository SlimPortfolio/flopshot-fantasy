import { CreateLeagueForm } from "@/components/leagues/CreateLeagueForm";

export default function NewLeaguePage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">Create a league</h1>
      <p className="text-zinc-600">
        A league is a group that plays together all season. You can add games to it after it&apos;s created.
      </p>
      <CreateLeagueForm />
    </main>
  );
}
