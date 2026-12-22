/** Round avatar: the Clerk profile photo when we have one, otherwise initials. */
export function Avatar({
  name,
  imageUrl,
  size = 32,
  className = "",
}: {
  name: string;
  imageUrl: string | null;
  size?: number;
  className?: string;
}) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";

  const style = { width: size, height: size };

  if (imageUrl) {
    return (
      // Plain <img>: these are tiny remote profile photos, so the Next image optimizer isn't needed.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={name}
        title={name}
        style={style}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <span
      title={name}
      aria-label={name}
      style={{ ...style, fontSize: size * 0.4 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-zinc-200 font-semibold text-zinc-700 ${className}`}
    >
      {initials}
    </span>
  );
}
