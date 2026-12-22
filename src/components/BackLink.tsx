"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * "← Back" that returns to wherever the user came from. If the page was opened
 * directly (no history in this tab), it goes to `fallbackHref` instead.
 */
export function BackLink({ fallbackHref }: { fallbackHref: string }) {
  const router = useRouter();

  return (
    <Link
      href={fallbackHref}
      onClick={(e) => {
        if (window.history.length > 1) {
          e.preventDefault();
          router.back();
        }
      }}
      className="text-sm text-zinc-500 hover:underline"
    >
      ← Back
    </Link>
  );
}
