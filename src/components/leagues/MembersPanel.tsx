"use client";

import { useRef } from "react";
import { Avatar } from "@/components/Avatar";

export type PanelMember = {
  userId: string;
  displayName: string;
  isHost: boolean;
  imageUrl: string | null;
};

const MAX_AVATARS = 5;

/** Compact avatar stack. Clicking it opens a dialog listing every member. */
export function MembersPanel({ members }: { members: PanelMember[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const shown = members.slice(0, MAX_AVATARS);
  const extra = members.length - shown.length;

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-label={`View all ${members.length} members`}
        className="flex items-center gap-3 rounded-full p-1 pr-3 hover:bg-zinc-100"
      >
        <span className="flex -space-x-2">
          {shown.map((m) => (
            <Avatar
              key={m.userId}
              name={m.displayName}
              imageUrl={m.imageUrl}
              size={32}
              className="ring-2 ring-white"
            />
          ))}
        </span>
        <span className="text-sm text-zinc-600">
          {extra > 0 ? `+ ${extra} more` : `${members.length} ${members.length === 1 ? "member" : "members"}`}
        </span>
      </button>

      {/* Native dialog: Escape closes it, and clicking the dimmed backdrop does too. */}
      <dialog
        ref={dialogRef}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto w-full max-w-md rounded-xl p-0 backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Members ({members.length})</h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-md border px-3 py-1 text-sm font-medium hover:bg-zinc-50"
            >
              Close
            </button>
          </div>
          <ul className="max-h-[60vh] divide-y overflow-y-auto">
            {members.map((m) => (
              <li key={m.userId} className="flex items-center gap-3 py-2">
                <Avatar name={m.displayName} imageUrl={m.imageUrl} size={32} />
                <span className="flex-1">{m.displayName}</span>
                {m.isHost && (
                  <span className="rounded-full bg-black px-2 py-0.5 text-xs font-medium text-white">
                    Host
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
