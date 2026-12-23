import { espnGetFrom } from "./client";
import { isSimEvent } from "@/lib/sim/tournament";

export type EventVenue = {
  course: string;
  /** "City, ST" for US events, "City, Country" elsewhere. Empty if ESPN has no address. */
  location: string;
};

type LeaderboardResponse = {
  events?: {
    courses?: {
      name?: string;
      host?: boolean;
      address?: { city?: string; state?: string; country?: string };
    }[];
  }[];
};

/** The host course for an event and where it is, or null when ESPN doesn't list one. */
export async function getEventVenue(eventId: string): Promise<EventVenue | null> {
  if (isSimEvent(eventId)) return { course: "Test National Golf Club", location: "Nowhere, ST" };
  const data = await espnGetFrom<LeaderboardResponse>(
    `/leaderboard?league=pga&event=${encodeURIComponent(eventId)}`,
    // Courses almost never change, so cache longer than live scores.
    60 * 60 * 6,
  );
  const courses = data.events?.[0]?.courses ?? [];
  const course = courses.find((c) => c.host) ?? courses[0];
  if (!course?.name) return null;

  const { city, state, country } = course.address ?? {};
  const region = country === "USA" ? state : country;
  return { course: course.name, location: [city, region].filter(Boolean).join(", ") };
}
