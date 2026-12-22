"use client";

import { useId, useState, type ReactNode } from "react";

export type TabItem = { id: string; label: string; content: ReactNode };

/**
 * Tabbed container. Every panel is rendered on the server and passed in as
 * `content`; this component only decides which one is visible.
 */
export function Tabs({ tabs, label }: { tabs: TabItem[]; label: string }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const baseId = useId();

  return (
    <div className="w-full min-w-0 rounded-xl border bg-white shadow-sm">
      <div role="tablist" aria-label={label} className="flex gap-1 border-b px-2 pt-2 sm:px-3">
        {tabs.map((tab) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              onClick={() => setActive(tab.id)}
              className={`-mb-px flex-1 rounded-t-md border-b-2 px-4 py-2.5 text-sm font-medium transition sm:flex-none ${
                selected
                  ? "border-black text-black"
                  : "border-transparent text-zinc-500 hover:text-black"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== active}
          className="p-2 sm:p-4"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
