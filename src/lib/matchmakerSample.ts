import { adventures } from "@/lib/data";
import { AXES, nextSteps } from "@/lib/fitness";
import { getACE, computeMatchScore, READY_MIN, STRETCH_MIN, type ACE } from "@/lib/ace";
import { SAMPLE_ACE } from "@/lib/homeCuration";
import type { StoryTrain } from "@/components/ui/custom/MatchmakerStory";

// The home page's Matchmaker preview, worked out on the server from real treks so the browser
// doesn't have to download the catalogue for it

// A sample group on the trek the example profile is ready for: one friend fitter, one less so,
// so the preview shows the group being held to its least-ready member.
const FRIENDS: { name: string; shift: Partial<Record<keyof ACE, number>> }[] = [
  { name: "Aarav", shift: { stamina: 1, power: 1, strength: 1, altitude: 1, nerve: 1 } },
  { name: "Meera", shift: { stamina: -2, power: -1, strength: -1, altitude: -2, nerve: -1 } },
];
function sampleGroup(samples: ReturnType<typeof sampleResults>) {
  const pick = samples.find((s) => s.score >= READY_MIN) ?? samples[0];
  const trekAce = getACE(pick.a);
  const members = [{ name: "You", ace: SAMPLE_ACE as ACE }, ...FRIENDS.map((f) => ({
    name: f.name,
    ace: Object.fromEntries(Object.entries(SAMPLE_ACE).map(([k, v]) => [k, Math.max(0, Math.min(5, v + (f.shift[k as keyof ACE] ?? 0)))])) as unknown as ACE,
  }))];
  return { trek: { name: pick.a.name, ace: trekAce }, members: members.map((m) => ({ ...m, score: computeMatchScore(m.ace, trekAce) })) };
}

// One real trek per bucket for the sample profile, so the preview shows the full range:
// the best "ready", the best "stretch", and the clearest "not yet".
function sampleResults() {
  // Skip treks without real capability data — an empty shape can't show a comparison
  const pool = adventures.filter((a) => !/nepal|bhutan/i.test(a.state) && a.type === "Trekking"
    && Object.values(getACE(a)).reduce((s: number, v) => s + (v as number), 0) >= 10);
  const scored = pool.map((a) => ({ a, score: computeMatchScore(SAMPLE_ACE, getACE(a)) }));
  const inRange = (min: number, max: number) => scored.filter((s) => s.score >= min && s.score < max);
  const best = (list: typeof scored) => [...list].sort((x, y) => y.score - x.score)[0];
  const worst = (list: typeof scored) => [...list].sort((x, y) => x.score - y.score)[0];
  return [best(inRange(80, 101)), best(inRange(55, 80)), worst(inRange(0, 55))].filter(Boolean);
}

// The training step for the example profile: the level up that opens the most, and the trek
// from the sample pool it turns from a stretch into ready
function sampleTrain(): StoryTrain | null {
  const pool = adventures.filter((a) => a.type === "Trekking" && !/nepal|bhutan/i.test(a.state));
  // The level up that opens the most and has a trek to show it on
  for (const step of nextSteps(SAMPLE_ACE, adventures)) {
    const lifted = { ...SAMPLE_ACE, [step.axis]: step.to } as ACE;
    const f = pool
      .map((a) => {
        const req = getACE(a);
        // What's still short after the level up, so the demo can show the gap closing cleanly
        const left = AXES.reduce((s, k) => s + Math.max(0, req[k] - lifted[k]), 0);
        return { a, req, left, before: computeMatchScore(SAMPLE_ACE, req), after: computeMatchScore(lifted, req) };
      })
      // A stretch that turns ready and was short on this capability; best if the new level is
      // exactly what it needs, then the fewest gaps left
      .filter((x) => x.before >= STRETCH_MIN && x.before < READY_MIN && x.after >= READY_MIN && x.req[step.axis] >= step.to)
      .sort((x, y) => Number(x.req[step.axis] !== step.to) - Number(y.req[step.axis] !== step.to) || x.left - y.left || y.after - x.after)[0];
    if (f) return { ...step, trek: { name: f.a.name, ace: f.req, before: f.before, after: f.after } };
  }
  return null;
}

/** Everything the preview shows for the example profile */
export function matchmakerSample() {
  const samples = sampleResults();
  return {
    train: sampleTrain(),
    samples: samples.map(({ a, score }) => ({ id: a.id, name: a.name, image: a.heroImage, ace: getACE(a), score })),
    group: sampleGroup(samples),
  };
}
export type MatchmakerSample = ReturnType<typeof matchmakerSample>;
