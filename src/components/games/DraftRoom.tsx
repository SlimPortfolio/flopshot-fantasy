"use client";
import { BackLink } from "@/components/BackLink";

import Link from "next/link";
import { compareByLastName } from "@/lib/draft/nameSort";
import { useCallback, useEffect, useMemo, useState } from "react";
import { makePick, pollDraft } from "@/app/games/draftActions";
import { pickSequence } from "@/lib/draft/order";
import type { DraftSetup, DraftSnapshot } from "@/lib/draft/types";

const POLL_MS = 1500;

type Tab = "players" | "board" | "team";
const TABS: { id: Tab; label: string }[] = [
  { id: "players", label: "Players" },
  { id: "board", label: "Board" },
  { id: "team", label: "My team" },
];

function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function DraftRoom({ setup, initial }: { setup: DraftSetup; initial: DraftSnapshot }) {
  const [snapshot, setSnapshot] = useState(initial);
  const [tab, setTab] = useState<Tab>("players");
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<"ranked" | "az">("ranked");
  const [pendingSelection, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Server time minus device time, learned from each poll, so the countdown follows
  // the server's clock. Until the first poll the device clock is assumed right.
  const [skew, setSkew] = useState(0);
  const [now, setNow] = useState(() => Date.parse(initial.serverNow));

  const apply = useCallback((next: DraftSnapshot) => {
    setSkew(Date.parse(next.serverNow) - Date.now());
    setSnapshot((current) => (next.picks.length >= current.picks.length ? next : current));
  }, []);

  const names = useMemo(
    () => new Map(setup.participants.map((p) => [p.userId, p])),
    [setup.participants],
  );
  const golfers = useMemo(() => new Map(setup.pool.map((g) => [g.id, g])), [setup.pool]);
  const sequence = useMemo(
    () => pickSequence(setup.order, setup.rounds, setup.draftOrder),
    [setup.order, setup.rounds, setup.draftOrder],
  );

  const drafting = snapshot.status === "drafting";
  const pickIndex = snapshot.picks.length;
  const clockUserId = drafting ? sequence[pickIndex] : undefined;
  const myTurn = clockUserId === setup.me;
  const taken = useMemo(() => new Set(snapshot.picks.map((p) => p.golferId)), [snapshot.picks]);

  // Poll while the draft runs. The server also uses these polls to make bot picks.
  useEffect(() => {
    if (!drafting) return;
    let cancelled = false;
    let inFlight = false;
    const id = setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await pollDraft(setup.gameId);
        if (!cancelled && "snapshot" in result) apply(result.snapshot);
      } catch {
        // A dropped poll is harmless; the next one catches up.
      } finally {
        inFlight = false;
      }
    }, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [drafting, setup.gameId, apply]);

  useEffect(() => {
    if (!snapshot.deadline) return;
    const id = setInterval(() => setNow(Date.now() + skew), 250);
    return () => clearInterval(id);
  }, [snapshot.deadline, skew]);

  // A selection only counts while that golfer is still available and it's our turn.
  const selected =
    pendingSelection && !taken.has(pendingSelection) && myTurn ? pendingSelection : null;

  async function draftSelected() {
    if (!selected || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await makePick(setup.gameId, selected);
      if ("error" in result) setError(result.error);
      else {
        apply(result.snapshot);
        setSelected(null);
      }
    } catch {
      setError("Couldn't reach the server. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const available = useMemo(() => {
    const q = search.trim().toLowerCase();
    const open = setup.pool.filter((g) => !taken.has(g.id) && (!q || g.name.toLowerCase().includes(q)));
    // The saved pool is already in ranked order.
    return sortMode === "az" ? open.sort(compareByLastName) : open;
  }, [setup.pool, taken, search, sortMode]);

  const myPicks = snapshot.picks.filter((p) => p.userId === setup.me);
  const remainingMs = snapshot.deadline ? Date.parse(snapshot.deadline) - now : null;
  const roundNumber = Math.floor(pickIndex / setup.order.length) + 1;
  const whoName = (userId: string | undefined) => {
    const p = userId ? names.get(userId) : undefined;
    return p ? p.displayName : "—";
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-1 flex-col gap-3 px-2 py-3 sm:px-6">
      <div>
        <BackLink fallbackHref={`/games/${setup.gameId}`} />
        <h1 className="text-xl font-semibold">Draft room</h1>
      </div>

      {/* Status banner: whose pick it is and how long they have. */}
      <section
        aria-live="polite"
        className={`rounded-xl border p-3 ${myTurn ? "border-emerald-400 bg-emerald-50" : "bg-white"}`}
      >
        {drafting ? (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-zinc-500">
                Round {roundNumber} of {setup.rounds} · Pick {pickIndex + 1} of {sequence.length}
              </p>
              <p className="truncate text-lg font-semibold">
                {myTurn ? "You're on the clock!" : `${whoName(clockUserId)} is picking`}
                {!myTurn && names.get(clockUserId ?? "")?.isBot && (
                  <span className="ml-2 rounded-full bg-zinc-200 px-2 py-0.5 align-middle text-xs font-medium">
                    BOT
                  </span>
                )}
              </p>
            </div>
            {remainingMs !== null && (
              <p
                className={`shrink-0 text-2xl font-semibold tabular-nums ${
                  remainingMs < 10_000 ? "text-red-600" : ""
                }`}
              >
                {formatClock(remainingMs)}
              </p>
            )}
          </div>
        ) : (
          <div>
            <p className="text-lg font-semibold">The draft is complete</p>
            <p className="text-sm text-zinc-600">
              Every roster is set.{" "}
              <Link href={`/games/${setup.gameId}`} className="underline">
                Back to the game
              </Link>
            </p>
          </div>
        )}
      </section>

      <div role="tablist" aria-label="Draft room sections" className="flex gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px flex-1 border-b-2 px-3 py-2.5 text-sm font-medium ${
              tab === t.id ? "border-black text-black" : "border-transparent text-zinc-500"
            }`}
          >
            {t.label}
            {t.id === "team" && ` (${myPicks.length}/${setup.rounds})`}
          </button>
        ))}
      </div>

      {tab === "players" && (
        <section className="flex flex-col gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${available.length} available golfers`}
            aria-label="Search available golfers"
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>Sort:</span>
            {(["ranked", "az"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSortMode(mode)}
                aria-pressed={sortMode === mode}
                className={`rounded-full border px-2.5 py-0.5 font-medium ${
                  sortMode === mode ? "bg-black text-white" : "hover:bg-zinc-50"
                }`}
              >
                {mode === "ranked" ? "Ranked" : "A-Z"}
              </button>
            ))}
            {sortMode === "ranked" && <span>by recent finishes</span>}
          </div>
          <ul className="divide-y rounded-lg border bg-white">
            {available.length === 0 && (
              <li className="px-3 py-6 text-center text-sm text-zinc-500">No golfers match.</li>
            )}
            {available.map((g) => {
              const isSelected = g.id === selected;
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    disabled={!myTurn || !drafting}
                    onClick={() => setSelected(isSelected ? null : g.id)}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm ${
                      isSelected ? "bg-black text-white" : "enabled:hover:bg-zinc-50"
                    }`}
                  >
                    {sortMode === "ranked" && (
                      <span
                        className={`w-8 shrink-0 tabular-nums ${isSelected ? "text-zinc-300" : "text-zinc-400"}`}
                      >
                        {g.rank}
                      </span>
                    )}
                    <span className="truncate">{g.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tab === "board" && (
        <section className="flex flex-col gap-3">
          {Array.from({ length: setup.rounds }, (_, round) => (
            <div key={round} className="overflow-hidden rounded-lg border bg-white">
              <h2 className="border-b bg-zinc-50 px-3 py-1.5 text-sm font-semibold">Round {round + 1}</h2>
              <ol className="divide-y text-sm">
                {setup.order.map((_, slot) => {
                  const index = round * setup.order.length + slot;
                  const owner = sequence[index];
                  const pick = snapshot.picks[index];
                  const isNow = drafting && index === pickIndex;
                  return (
                    <li
                      key={index}
                      className={`flex items-center gap-3 px-3 py-2 ${isNow ? "bg-emerald-50" : ""}`}
                    >
                      <span className="w-7 shrink-0 tabular-nums text-zinc-400">{index + 1}</span>
                      <span className={`w-28 shrink-0 truncate sm:w-40 ${owner === setup.me ? "font-semibold" : ""}`}>
                        {whoName(owner)}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {pick ? (
                          <>
                            {golfers.get(pick.golferId)?.name ?? "Unknown golfer"}
                            {pick.auto && <span className="ml-1 text-xs text-zinc-500">(auto)</span>}
                          </>
                        ) : isNow ? (
                          <span className="text-emerald-700">On the clock</span>
                        ) : (
                          <span className="text-zinc-300">—</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </section>
      )}

      {tab === "team" && (
        <section>
          {myPicks.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-zinc-500">
              You haven&apos;t drafted anyone yet.
            </p>
          ) : (
            <ol className="divide-y rounded-lg border bg-white text-sm">
              {myPicks.map((p) => (
                <li key={p.pickNumber} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="w-12 shrink-0 text-zinc-400">Pick {p.pickNumber}</span>
                  <span className="truncate">{golfers.get(p.golferId)?.name ?? "Unknown golfer"}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {/* Sticky confirm bar, so the Draft button is always under the thumb. */}
      {tab === "players" && myTurn && drafting && (
        <div className="sticky bottom-0 -mx-2 border-t bg-white p-3 sm:mx-0 sm:rounded-lg sm:border">
          <button
            type="button"
            onClick={draftSelected}
            disabled={!selected || submitting}
            className="w-full rounded-md bg-emerald-600 px-4 py-3 font-semibold text-white disabled:bg-zinc-200 disabled:text-zinc-500"
          >
            {submitting
              ? "Drafting..."
              : selected
                ? `Draft ${golfers.get(selected)?.name}`
                : "Select a golfer to draft"}
          </button>
        </div>
      )}
    </main>
  );
}
