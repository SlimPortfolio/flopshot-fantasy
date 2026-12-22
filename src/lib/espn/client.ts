// Thin wrapper around ESPN's public (undocumented) golf endpoints.
// Only this module should call ESPN directly.

const ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports/golf/pga";

export async function espnGet<T>(path: string): Promise<T> {
  const res = await fetch(`${ESPN_BASE}${path}`, { next: { revalidate: 60 } });
  if (!res.ok) {
    throw new Error(`ESPN request failed: ${res.status} ${path}`);
  }
  return (await res.json()) as T;
}
