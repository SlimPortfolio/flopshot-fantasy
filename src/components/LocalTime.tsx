"use client";

/** Renders an ISO timestamp in the viewer's own timezone and locale. */
export function LocalTime({
  iso,
  dateOnly = false,
}: {
  iso: string;
  dateOnly?: boolean;
}) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {new Date(iso).toLocaleString(
        undefined,
        dateOnly
          ? { dateStyle: "medium" }
          : { dateStyle: "medium", timeStyle: "short" },
      )}
    </time>
  );
}
