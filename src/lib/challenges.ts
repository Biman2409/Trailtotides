// Mate challenges: a number of adventures to finish by a date, with friends. Progress comes from
// trip logs, by the date each trip is logged under.

export const MAX_GOAL = 20;
export const MAX_IN_CHALLENGE = 10;
/** Running at once, for one person who starts them */
export const MAX_RUNNING = 5;

export interface Racer { name: string; me: boolean; username: string | null; avatarId: number | null; avatarUrl: string | null; done: number }
export interface Challenge {
  id: string; goal: number; starts: string; ends: string; mine: boolean;
  /** Asked, and you haven't answered yet */
  asked: string | null;
  people: Racer[];
  /** Mates who haven't answered */
  waiting: number;
  over: boolean;
}

export function progress(log: { slug: string; date: string }[], c: { starts: string; ends: string }): number {
  return new Set(log.filter((t) => typeof t.date === "string" && t.date.slice(0, 10) >= c.starts && t.date.slice(0, 10) <= c.ends).map((t) => t.slug)).size;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Month ends about three, six and twelve months out */
export function endChoices(today: string): { day: string; label: string }[] {
  const d = new Date(`${today}T00:00:00Z`);
  return [3, 6, 12].map((n) => ({ day: iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 0))), n })).map(({ day }) => ({ day, label: endLabel(day) }))
    // Late in a month the nearest one can be too close to be a challenge
    .filter((c) => (Date.parse(c.day) - d.getTime()) / 86400_000 >= 28);
}
export const endLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const goalLine = (goal: number) => `${goal} ${goal === 1 ? "adventure" : "adventures"}`;

/** How it stands, in one line */
export function challengeLine(c: Pick<Challenge, "goal" | "people" | "over" | "waiting">): string {
  const made = c.people.filter((p) => p.done >= c.goal);
  const names = made.map((p) => (p.me ? "You" : p.name.split(/\s+/)[0]));
  if (made.length && made.length === c.people.length && c.people.length > 1) return "Everyone made it. Chai's on nobody.";
  if (made.length) return `${names.length > 2 ? `${names.length} people` : names.join(" and ")} made it${c.over ? "." : " already."}`;
  if (c.over) return "Nobody made it this time. The mountains will wait.";
  const lead = [...c.people].sort((a, b) => b.done - a.done)[0];
  if (!lead?.done) return c.people.length < 2 && c.waiting ? "Waiting for your mates to say yes." : "All square at the trailhead.";
  const top = c.people.filter((p) => p.done === lead.done);
  if (c.people.length < 2) return `${c.goal - lead.done} to go.`;
  return top.length > 1 ? `Neck and neck on ${lead.done}.` : `${lead.me ? "You're" : `${lead.name.split(/\s+/)[0]}'s`} ahead with ${lead.done}.`;
}
