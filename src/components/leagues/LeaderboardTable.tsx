"use client";

import { useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { formatMoney } from "@/lib/format";

export type LeaderboardRow = {
  userId: string;
  displayName: string;
  imageUrl: string | null;
  firsts: number;
  seconds: number;
  thirds: number;
  prizeCents: number;
};

type SortKey = "displayName" | "firsts" | "seconds" | "thirds" | "prizeCents";
type SortDir = "asc" | "desc";

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: "displayName", label: "Name", numeric: false },
  { key: "firsts", label: "🥇 1st", numeric: true },
  { key: "seconds", label: "🥈 2nd", numeric: true },
  { key: "thirds", label: "🥉 3rd", numeric: true },
  { key: "prizeCents", label: "Prize money", numeric: true },
];

/** Searchable, filterable, sortable table of every member in the league. */
export function LeaderboardTable({ rows }: { rows: LeaderboardRow[] }) {
  const [search, setSearch] = useState("");
  const [podiumOnly, setPodiumOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("prizeCents");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (q && !r.displayName.toLowerCase().includes(q)) return false;
      if (podiumOnly && r.firsts + r.seconds + r.thirds === 0) return false;
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return filtered.sort((a, b) => {
      const primary =
        sortKey === "displayName"
          ? a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" })
          : a[sortKey] - b[sortKey];
      // Ties fall back to name so the order is stable.
      return primary * dir || a.displayName.localeCompare(b.displayName);
    });
  }, [rows, search, podiumOnly, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      // Names read best A-Z; counts and money read best highest first.
      setSortDir(key === "displayName" ? "asc" : "desc");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name"
          aria-label="Search members by name"
          className="w-full max-w-xs rounded-md border px-3 py-1.5 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={podiumOnly}
            onChange={(e) => setPodiumOnly(e.target.checked)}
          />
          Podium finishers only
        </label>
        <span className="text-sm text-zinc-500 sm:ml-auto">
          {visible.length} of {rows.length} {rows.length === 1 ? "member" : "members"}
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 text-zinc-600">
            <tr>
              {COLUMNS.map((col) => {
                const active = col.key === sortKey;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                    className={`px-3 py-2 font-medium ${col.numeric ? "text-right" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 whitespace-nowrap hover:text-black"
                    >
                      {col.label}
                      <span aria-hidden className={active ? "text-black" : "text-zinc-300"}>
                        {active ? (sortDir === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="px-3 py-6 text-center text-zinc-500">
                  No members match.
                </td>
              </tr>
            ) : (
              visible.map((r) => (
                <tr key={r.userId}>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2">
                      <Avatar name={r.displayName} imageUrl={r.imageUrl} size={24} />
                      <span className="truncate">{r.displayName}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.firsts}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.seconds}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.thirds}</td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">
                    {formatMoney(r.prizeCents)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
