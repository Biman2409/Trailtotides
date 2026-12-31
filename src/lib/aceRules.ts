// The rules behind every adventure's ACE scores. Four scores are worked out from the route itself
// (its trail file in src/lib/trails); four are judged against the written scale below. The scores
// are stored in data.ts, and tests/ace.test.ts fails when one drifts from these rules.
//
// Each level means the same thing for a trek as for a person: the Matchmaker's questions
// (matchmakerQuestions.ts) place people on this scale too.
import type { AceAxis } from "./ace";

/** What an adventure asks for at each level, 1 to 5 (0 = it doesn't ask for this at all) */
export const ACE_SCALE: Record<AceAxis, [string, string, string, string, string]> = {
  stamina: [
    "A short day out: up to three hours on the move.",
    "One long day, or two or three short ones.",
    "Two to four days with five to eight hours on the longest, or more days that are shorter.",
    "Three days or more with over eight hours on the longest, or five or more of five to eight hours.",
    "A week or more with days over eight hours, or five days with one over ten.",
  ],
  power: [
    "Under 500 m of climbing on the biggest day.",
    "Between 500 and 1,000 m of climbing on the biggest day.",
    "A day that climbs over 1,000 m, or a push to a pass or top above 4,500 m.",
    "A day that climbs over 1,000 m to a top above 4,500 m, or three or more days over 1,000 m or above 5,000 m.",
    "A mountaineering summit day.",
  ],
  strength: [
    "A small bag for a day or two.",
    "A daypack for three or four days.",
    "A daypack for five days or more, or for less over rough ground.",
    "A pack over boulders, moraine or steep snow, for five days or more.",
    "Climbing gear and warm layers on snow and ice.",
  ],
  agility: [
    "A clear or paved path.",
    "An ordinary mountain trail: roots, stones and steep grass.",
    "Snow in microspikes, loose stones or stream crossings in places.",
    "Boulders, moraine, scree or steep snow for hours.",
    "Glacier or ice in crampons, with an ice axe and rope.",
  ],
  water: [
    "Small streams, crossed on stones.",
    "Wading a cold stream or river, knee-deep or more.",
    "Calm open water, or easy rapids in a raft with a guide and a life jacket.",
    "Big rapids, or swimming in moving water.",
    "Strong currents or rough open water.",
  ],
  altitude: [
    "Stays below 2,500 m.",
    "Tops out between 2,500 and 3,000 m.",
    "Tops out between 3,000 and 3,900 m.",
    "Tops out between 3,900 and 4,700 m.",
    "Goes above 4,700 m.",
  ],
  focus: [
    "Nothing exposed.",
    "Steep slopes in places.",
    "Stretches of narrow path or steep snow where a slip matters.",
    "A steep snow slope, ledge or crevassed ground, often with a rope.",
    "Long stretches where one mistake could be fatal.",
  ],
  nerve: [
    "Villages, lodges or a road never far away.",
    "Nights out, but a road within a day or two's walk.",
    "Several nights without a road close by, and little or no signal.",
    "Camping over a high pass or in a wild valley, where turning back is slow.",
    "Days from the nearest road, where rescue is hours away or more.",
  ],
};

// Rides are scored on the same levels. A motorbike does the climbing, so on one:
//   Stamina: 3 for one to two weeks of 6–8 hour days, 4 from two weeks. Pedalling is scored as walking is.
//   Power: 2 on roads, 3 off-road, 4 pedalling long climbs above 3,500 m day after day.
//   Strength: 3 to handle a loaded bike, 4 when it's off-road for days.
//   Agility: 3 on gravel and broken road, 4 on boulders, scree or river beds.
//   Water: 1 for stream crossings on the road, 2 for riding through rivers.
//   Altitude, Focus and Nerve: exactly as on foot.

export interface RouteDay { km?: number; up?: number; down?: number; kind?: string; topEle?: number }

/** Hours of actual walking: 3 km an hour, plus an hour per 350 m up and per 800 m down */
export const walkingHours = (d: RouteDay) => (d.km ?? 0) / 3 + (d.up ?? 0) / 350 + (d.down ?? 0) / 800;

/** A trail's days with the highest point each one reaches: where it starts plus the climb, never above the trek's own top */
export function routeDays(trail: { days: (RouteDay & { sleepEle?: number | null })[] }, topM: number): RouteDay[] {
  let start = 0;
  return trail.days.map((d) => {
    const from = start || (d.sleepEle ?? 0) - (d.up ?? 0) + (d.down ?? 0);
    if (d.sleepEle) start = d.sleepEle;
    return { ...d, topEle: Math.max(d.sleepEle ?? 0, Math.min(topM, from + (d.up ?? 0))) };
  });
}

/** Walking days, and rest days with a real walk (three hours or more) */
const onFoot = (days: RouteDay[]) => days.filter((d) => (d.kind === "walk" && (d.km ?? 0) > 1) || (d.kind === "rest" && walkingHours(d) >= 3));

const levelOf = (n: number, steps: [number, number, number, number]) => 1 + steps.filter((s) => n >= s).length;

/** The longest day and the number of days, put together the way a person's two Stamina answers are */
export function staminaFor(days: RouteDay[]): number {
  const walked = onFoot(days);
  const longest = levelOf(Math.max(...walked.map(walkingHours)), [3.1, 5, 8, 10]);
  const inARow = levelOf(walked.length, [2, 3, 5, 7]);
  const weak = Math.min(longest, inARow), strong = Math.max(longest, inARow);
  const lean = strong - weak <= 1 ? 0.5 : strong - weak === 2 ? 0.35 : 0.25;
  return Math.round(weak * (1 - lean) + strong * lean);
}

/** The biggest climbs. Optional walks on rest days don't count. */
export function powerFor(days: RouteDay[]): number {
  const walked = days.filter((d) => d.kind === "walk");
  const big = walked.filter((d) => (d.up ?? 0) >= 1000 || ((d.up ?? 0) >= 400 && (d.topEle ?? 0) >= 5000));
  if (big.length >= 3 || walked.some((d) => (d.up ?? 0) >= 1000 && (d.topEle ?? 0) >= 4500)) return 4;
  if (big.length > 0 || walked.some((d) => (d.up ?? 0) >= 400 && (d.topEle ?? 0) >= 4500)) return 3;
  return walked.some((d) => (d.up ?? 0) >= 500) ? 2 : 1;
}

/** Days with a pack on, one more on rough ground */
export function strengthFor(days: RouteDay[], agility: number): number {
  if (agility >= 5) return 5;
  const n = onFoot(days).length;
  return (n <= 2 ? 1 : n <= 4 ? 2 : 3) + (agility >= 4 ? 1 : 0);
}

/** The highest point reached, in metres */
export const altitudeFor = (m: number) => (m <= 0 ? 0 : levelOf(m, [2500, 3000, 3900, 4700]));
