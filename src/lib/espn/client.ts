// Thin wrapper around ESPN's public (undocumented) golf endpoints.
// Only this module should call ESPN directly.

const ESPN_GOLF = "https://site.api.espn.com/apis/site/v2/sports/golf";
const ESPN_BASE = `${ESPN_GOLF}/pga`;

async function fetchJson<T>(url: string, revalidate: number): Promise<T> {
  const res = await fetch(url, { next: { revalidate } });
  if (!res.ok) {
    throw new Error(`ESPN request failed: ${res.status} ${url}`);
  }
  return (await res.json()) as T;
}

/** A PGA Tour endpoint, e.g. "/scoreboard". */
export function espnGet<T>(path: string): Promise<T> {
  return fetchJson<T>(`${ESPN_BASE}${path}`, 60);
}

/** Like espnGet, but never cached. For responses too big for Next's 2 MB fetch cache. */
export async function espnGetFresh<T>(path: string): Promise<T> {
  const url = `${ESPN_BASE}${path}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`ESPN request failed: ${res.status} ${url}`);
  return (await res.json()) as T;
}

/** An endpoint shared across golf tours, e.g. "/leaderboard?...". */
export function espnGetFrom<T>(path: string, revalidateSeconds = 60): Promise<T> {
  return fetchJson<T>(`${ESPN_GOLF}${path}`, revalidateSeconds);
}
