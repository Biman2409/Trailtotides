// ACE™ scoring, ranks, Matchmaker answers and group matching, run against the real code.
// Run: npm test   (node --test with tests/register.mjs, no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";
import { adventures } from "../src/lib/data";
import { metresOf } from "../src/lib/utils";
import { getTrail } from "../src/lib/trails";
import { ACE_SCALE, altitudeFor, powerFor, routeDays, staminaFor, strengthFor } from "../src/lib/aceRules";
import { getACE, hasRealACE, aceTotal, DIFFICULTY_BANDS, computeMatchScore, computeDifficulty, difficultyOf, READY_MIN, STRETCH_MIN, type ACE, difficultyLabel, isEstimated } from "../src/lib/ace";
import { currentAce, upgradeAnswers } from "../src/lib/aceUpgrade";
import { suitsBeginners } from "../src/lib/trekLists";
import { acesOf } from "../src/lib/personPage";
import { aceToLevels, seatAce } from "../src/lib/matchGroups";
import { computeAceFromAnswers, combineDualAxis, computeDecayMultipliers, NOT_SURE, MIN_TOTAL_MULTIPLIER, QUICK_QUESTION_COUNT, FULL_QUESTION_COUNT } from "../src/lib/matchmakerScoring";
import { CAPABILITY_QUESTIONS } from "../src/lib/matchmakerQuestions";
import { AXES, bucketFor, gapsFor, groupMatches, groupFloor, decodeMembers, trainingTip, TRAINING_TIPS, weeksToReady, creditFromTrips } from "../src/lib/fitness";
import { getTierLabel, TIER_LIST } from "../src/lib/tiers";
import { XP, XP_ACTIONS, XP_TIERS, TOP_XP, ALL_XP, xpFor, gainsSince, nextWays, getTier as getXpTier, getProgressPct, type XPCounts, type XPGroup } from "../src/lib/xp";
import { ALL_BADGES, badgeProgress, getAchievements } from "../src/lib/achievements";

const flat = (n: number): ACE => Object.fromEntries(AXES.map((a) => [a, n])) as unknown as ACE;
const withAxis = (base: number, axis: keyof ACE, v: number): ACE => ({ ...flat(base), [axis]: v });
const allAnswers = (letter: string) => Object.fromEntries(CAPABILITY_QUESTIONS.map((q) => [q.key, letter]));
const FRESH = { "decay-recency": "A", "decay-activity": "E" }; // trained this month, 5+ times a week

// ── Adventure profiles ──────────────────────────────────────────────────────

test("every adventure's ACE profile is whole numbers 0–5", () => {
  for (const a of adventures) for (const [k, v] of Object.entries(getACE(a))) {
    assert.ok(Number.isInteger(v) && v >= 0 && v <= 5, `${a.slug} ${k}=${v}`);
  }
});

test("water activities need water; nothing on land needs water above 4", () => {
  for (const a of adventures) {
    const ace = getACE(a);
    if (["River Rafting", "Diving", "Kayaking"].includes(a.type)) assert.ok(ace.water > 0, a.slug);
    else assert.ok(ace.water <= 4, `${a.slug} water ${ace.water}`);
  }
});

test("difficultyOf is the one difficulty every page shows", () => {
  for (const a of adventures) {
    assert.equal(difficultyOf(a), computeDifficulty(getACE(a)));
    assert.equal(a.difficulty, difficultyOf(a), `${a.slug}: the label typed in data.ts is out of date`);
  }
});

test("difficulty is the total of the eight scores, and the bands leave no gaps", () => {
  assert.equal(DIFFICULTY_BANDS[0].min, 0);
  assert.equal(DIFFICULTY_BANDS.at(-1)!.max, 40);
  for (let i = 1; i < DIFFICULTY_BANDS.length; i++) assert.equal(DIFFICULTY_BANDS[i].min, DIFFICULTY_BANDS[i - 1].max + 1);
  for (const a of adventures) {
    const total = aceTotal(getACE(a)), band = DIFFICULTY_BANDS.find((b) => b.label === difficultyOf(a))!;
    assert.ok(total >= band.min && total <= band.max, `${a.slug} ${total} is ${band.label}`);
  }
  // One high score doesn't change the label: only the total does
  assert.equal(computeDifficulty({ ...flat(1), altitude: 5 }), "Easy");
});

test("every adventure has a hand-set ACE profile (no estimates left)", () => {
  assert.deepEqual(adventures.filter((a) => !hasRealACE(a)).map((a) => a.slug), []);
});

test("altitude follows the highest point, the same way for every adventure on land", () => {
  for (const a of adventures.filter((x) => x.type !== "River Rafting")) {
    const m = metresOf(a.altitude);
    assert.ok(m > 1000 && m < 7000, `${a.slug} reads as ${m} m`);
    assert.equal(getACE(a).altitude, altitudeFor(m), `${a.slug} ${m} m`);
  }
});

test("stamina, power and strength are what each trek's route works out to", () => {
  let checked = 0;
  for (const a of adventures.filter((x) => x.type === "Trekking")) {
    const trail = getTrail(a.slug), ace = getACE(a);
    if (!trail) continue;
    const days = routeDays(trail, metresOf(a.altitude));
    assert.deepEqual([ace.stamina, ace.power, ace.strength], [staminaFor(days), powerFor(days), strengthFor(days, ace.agility)], a.slug);
    checked++;
  }
  assert.ok(checked > 50, `${checked} treks checked`);
});

test("on foot, water is wading at most: nobody needs to swim for a trek", () => {
  for (const a of adventures.filter((x) => ["Trekking", "Mountaineering"].includes(x.type))) assert.ok(getACE(a).water <= 2, a.slug);
});

test("a healthy first-timer isn't told Not yet for every trek", () => {
  // Fit, never slept above 2,500 m, can't swim but fine wading
  const first: ACE = { stamina: 3, power: 3, strength: 3, agility: 3, water: 2, altitude: 2, focus: 3, nerve: 2 };
  const verdict = (slug: string) => bucketFor(computeMatchScore(first, getACE(adventures.find((a) => a.slug === slug)!))).key;
  assert.equal(verdict("triund"), "ready");
  assert.equal(verdict("kedarkantha-trek"), "stretch");
  assert.equal(verdict("everest-base-camp"), "not-yet");
});

test("a result saved from the old quiz is read on today's scale, once", () => {
  const old: ACE = { stamina: 3, power: 3, strength: 3, agility: 3, water: 2, altitude: 3, focus: 5, nerve: 2 };
  const answers = { "stamina-1": "C", "altitude-1": "C", "focus-1": "E", "nerve-1": "B" };
  const now = currentAce(old, answers);
  assert.deepEqual(now, { ...old, altitude: 4, focus: 2, nerve: 4 });
  assert.deepEqual(currentAce(now, upgradeAnswers(answers)), now); // never moved twice
  assert.deepEqual(currentAce(old, undefined), old);
  assert.deepEqual(currentAce(old, { "altitude-2": "C", "nerve-2": "B" }), old);
  // What a health answer took off stays off: altitude answered D (4) but scored 3
  assert.equal(currentAce({ ...old, altitude: 3 }, { "altitude-1": "D", "nerve-1": "B" }).altitude, 4);
});

test("anything that isn't a trek is marked as an estimate", () => {
  for (const a of adventures) {
    assert.equal(isEstimated(a), a.type !== "Trekking", a.slug);
    assert.equal(difficultyLabel(a), a.type === "Trekking" ? difficultyOf(a) : `${difficultyOf(a)} (est.)`);
  }
});

test("a group counts each member's result as it is today", async () => {
  const meta: Record<string, object> = {
    retook: { ace_profile: { stamina: 4, power: 4, strength: 4, agility: 4, water: 2, altitude: 4, focus: 3, nerve: 3 }, ace_profile_answers: { "altitude-2": "D", "nerve-2": "C" } },
    oldQuiz: { ace_profile: { stamina: 3, power: 3, strength: 3, agility: 3, water: 2, altitude: 3, focus: 5, nerve: 2 }, ace_profile_answers: { "altitude-1": "C", "nerve-1": "B" } },
    noResult: {},
  };
  const admin = { auth: { admin: { getUserById: async (id: string) => {
    if (id === "broken") throw new Error("offline");
    return { data: { user: meta[id] ? { user_metadata: meta[id] } : null } };
  } } } } as unknown as Parameters<typeof acesOf>[0];
  const now = await acesOf(admin, ["retook", "oldQuiz", "noResult", "broken", "retook"]);
  const joined = [1, 1, 1, 1, 1, 1, 1, 1], levels = (user_id: string) => aceToLevels(seatAce({ user_id, ace: joined }, now));
  assert.deepEqual(levels("retook"), [4, 4, 4, 4, 2, 4, 3, 3]);
  assert.deepEqual(levels("oldQuiz"), [3, 3, 3, 3, 2, 4, 2, 4]);
  assert.deepEqual(levels("noResult"), joined);
  assert.deepEqual(levels("broken"), joined);
});

test("hard treks aren't offered as gentle ones", () => {
  for (const a of adventures.filter((x) => x.type === "Trekking" && suitsBeginners(x))) {
    const ace = getACE(a);
    assert.ok(["Easy", "Moderate"].includes(difficultyOf(a)) && ace.agility <= 3 && ace.focus <= 2 && ace.water <= 1, a.slug);
  }
});

test("answers from the old quiz keep their meaning", () => {
  assert.deepEqual(upgradeAnswers({ "stamina-1": "C", "altitude-1": "C", "focus-1": "E", "nerve-1": "B" }), { "stamina-1": "C", "focus-2": "B", "altitude-2": "D" });
  assert.deepEqual(upgradeAnswers({ "altitude-1": "A" }), {}); // asked again: it was two answers in one
  assert.deepEqual(upgradeAnswers({ "altitude-2": "B", "nerve-2": "D" }), { "altitude-2": "B", "nerve-2": "D" });
});

test("every score has five written levels, all different", () => {
  for (const ax of AXES) assert.equal(new Set(ACE_SCALE[ax]).size, 5, ax);
});

test("a height with a place name in brackets keeps its own digits", () => {
  assert.equal(metresOf("4,607 m (Viewpoint 1)"), 4607);
  assert.equal(metresOf(undefined), 0);
});

test("difficulty labels sit where the routes do (calibration anchors)", () => {
  const d = (slug: string) => difficultyOf(adventures.find((a) => a.slug === slug)!);
  assert.equal(d("triund"), "Easy");
  for (const s of ["kedarkantha-trek", "brahmatal", "hampta-pass", "rishikesh-river-rafting"]) assert.equal(d(s), "Moderate", s);
  for (const s of ["everest-base-camp", "goechala", "kashmir-great-lakes", "manali-leh-bike-expedition"]) assert.equal(d(s), "Hard", s);
  assert.equal(d("pin-parvati-pass"), "Extreme");
  assert.equal(d("lobuche-peak"), "Extreme");
  assert.equal(d("bali-pass"), "Advanced");
});

test("difficulty spread: no band holds more than 60% of adventures", () => {
  const counts: Record<string, number> = {};
  for (const a of adventures) counts[difficultyOf(a)] = (counts[difficultyOf(a)] ?? 0) + 1;
  for (const [k, n] of Object.entries(counts)) assert.ok(n / adventures.length <= 0.6, `${k}: ${n}`);
});

// ── Match score ─────────────────────────────────────────────────────────────

test("meeting every requirement is 100 and Ready", () => {
  for (const a of adventures) {
    const req = getACE(a);
    assert.equal(computeMatchScore(req, req), 100, a.slug);
    assert.equal(bucketFor(computeMatchScore(flat(5), req)).key, "ready", a.slug);
  }
});

test("an adventure with no requirements matches everyone", () => {
  assert.equal(computeMatchScore(flat(1), flat(0)), 100);
});

test("axes an adventure doesn't need (0) never count against you", () => {
  const req = { ...flat(3), water: 0 };
  assert.equal(computeMatchScore({ ...flat(3), water: 1 }, req), 100);
});

test("a 2-level gap on any one axis is never Ready", () => {
  for (const a of adventures) {
    const req = getACE(a);
    for (const ax of AXES) {
      if (req[ax] < 3) continue;
      const s = computeMatchScore({ ...flat(5), [ax]: req[ax] - 2 }, req);
      assert.ok(s < READY_MIN, `${a.slug} ${ax} short by 2 scored ${s}`);
    }
  }
});

test("a 3-level gap on any one axis is Not yet, however strong the rest", () => {
  for (const a of adventures) {
    const req = getACE(a);
    for (const ax of AXES) {
      if (req[ax] < 4) continue;
      const s = computeMatchScore({ ...flat(5), [ax]: req[ax] - 3 }, req);
      assert.ok(s < STRETCH_MIN, `${a.slug} ${ax} short by 3 scored ${s}`);
    }
  }
});

test("the case that was wrong: Altitude 1 for Hampta Pass (4,298 m) is Not yet", () => {
  const hampta = adventures.find((a) => a.slug === "hampta-pass")!;
  assert.equal(bucketFor(computeMatchScore(withAxis(5, "altitude", 1), getACE(hampta))).key, "not-yet");
});

test("raising any axis never lowers the match", () => {
  for (const a of adventures.slice(0, 20)) {
    const req = getACE(a);
    for (const base of [1, 2, 3, 4]) for (const ax of AXES) {
      assert.ok(computeMatchScore(withAxis(base, ax, base + 1), req) >= computeMatchScore(flat(base), req), `${a.slug} ${ax}`);
    }
  }
});

test("bucket thresholds: 80 Ready, 55 Stretch, below Not yet", () => {
  assert.equal(bucketFor(80).key, "ready");
  assert.equal(bucketFor(79).key, "stretch");
  assert.equal(bucketFor(55).key, "stretch");
  assert.equal(bucketFor(54).key, "not-yet");
});

test("gaps are listed biggest first and only where the adventure needs more", () => {
  const pin = adventures.find((a) => a.slug === "pin-parvati-pass")!;
  const g = gapsFor(flat(3), pin);
  assert.ok(g.every((x) => x.need > x.have));
  for (let i = 1; i < g.length; i++) assert.ok(g[i - 1].need - g[i - 1].have >= g[i].need - g[i].have);
});

// ── Matchmaker answers → profile ────────────────────────────────────────────

test("all-E answers, freshly trained and healthy, give 5 on every axis (Apex)", () => {
  const r = computeAceFromAnswers(allAnswers("E"), FRESH, null);
  assert.deepEqual(Object.values(r.ace), Array(8).fill(5));
  assert.equal(getTierLabel(Object.values(r.ace).reduce((a, b) => a + b, 0)), "Apex");
});

test("all-A answers give 1 on every axis (Pathfinder), never 0", () => {
  const r = computeAceFromAnswers(allAnswers("A"), { "decay-recency": "E", "decay-activity": "A" }, null);
  assert.deepEqual(Object.values(r.ace), Array(8).fill(1));
});

test("'Not sure' on every question scores the cautious 1, not a guess", () => {
  const r = computeAceFromAnswers(allAnswers(NOT_SURE), FRESH, null);
  assert.deepEqual(Object.values(r.ace), Array(8).fill(1));
});

test("unanswered questions also score 1", () => {
  const r = computeAceFromAnswers({}, FRESH, null);
  assert.ok(Object.values(r.ace).every((v) => v === 1));
});

test("dual answers far apart lean to the weaker one", () => {
  assert.equal(combineDualAxis(5, 5), 5);
  assert.equal(combineDualAxis(4, 5), 5);
  assert.equal(combineDualAxis(1, 5), 2);
  assert.equal(combineDualAxis(2, 4), 3);
});

test("detraining only lowers physical axes, and never by more than half", () => {
  const worst = computeDecayMultipliers(1, 1);
  for (const v of Object.values(worst)) assert.ok(v! >= 0.5 && v! < 1);
  const r = computeAceFromAnswers(allAnswers("E"), { "decay-recency": "E", "decay-activity": "A" }, {
    cardioRespiratory: true, jointInjury: true, ongoingMedicalNeeds: true, medicationEffects: true, smokingTier: 5, alcoholTier: 5,
  } as never);
  for (const ax of AXES) assert.ok(r.totalMultiplier[ax] >= MIN_TOTAL_MULTIPLIER, ax);
  for (const ax of AXES) assert.ok(r.ace[ax] >= 1 && r.ace[ax] <= 5, ax);
});

test("question counts match the quiz", () => {
  assert.equal(CAPABILITY_QUESTIONS.length, 12);
  assert.ok(QUICK_QUESTION_COUNT < FULL_QUESTION_COUNT);
});

// ── Ranks (ACE total) ───────────────────────────────────────────────────────

test("every possible total 8–40 has exactly one rank, in order", () => {
  let last = 0;
  for (let t = 8; t <= 40; t++) {
    const label = getTierLabel(t);
    const rank = TIER_LIST.find((x) => x.label === label)!.rank;
    assert.ok(rank >= 1 && rank >= last, `total ${t}`);
    last = rank;
  }
  assert.equal(getTierLabel(39), "Vanguard");
  assert.equal(getTierLabel(40), "Apex");
});

// ── Training ────────────────────────────────────────────────────────────────

test("training tips are specific to the next level, for every axis and level", () => {
  for (const ax of AXES) {
    const tips = new Set<string>();
    for (let from = 1; from <= 4; from++) {
      const t = trainingTip(ax, from, from + 1);
      assert.ok(t.length > 20, `${ax} ${from}`);
      tips.add(t);
    }
    assert.equal(tips.size, 4, `${ax} has four distinct steps`);
    assert.ok(TRAINING_TIPS[ax]);
  }
});

test("weeks to ready leaves altitude out (it isn't trained at home)", () => {
  assert.equal(weeksToReady([{ axis: "altitude", have: 1, need: 5 }]), 0);
  assert.equal(weeksToReady([{ axis: "stamina", have: 2, need: 4 }]), 8);
});

test("completing an adventure can only raise a profile", () => {
  const { ace } = creditFromTrips(flat(1), ["kedarkantha-trek"], adventures);
  for (const ax of AXES) assert.ok(ace[ax] >= 1);
  const { ace: high } = creditFromTrips(flat(5), ["kedarkantha-trek"], adventures);
  assert.deepEqual(high, flat(5));
});

// ── Groups ──────────────────────────────────────────────────────────────────

test("group: one member with a critical altitude gap keeps the group off high treks", () => {
  const members = [{ name: "A", ace: flat(5) }, { name: "B", ace: flat(5) }, { name: "C", ace: withAxis(5, "altitude", 1) }];
  const { everyone } = groupMatches(members, adventures);
  for (const r of everyone) assert.ok(getACE(r.adventure).altitude <= 3, `${r.adventure.slug} listed for everyone`);
  const ebc = groupMatches(members, adventures.filter((a) => a.slug === "everest-base-camp"));
  assert.equal(ebc.everyone.length, 0);
});

test("group: the weakest member is the one named, and their gaps are given", () => {
  const members = [{ name: "Strong", ace: flat(5) }, { name: "Weak", ace: flat(2) }];
  const { everyone, someStretch } = groupMatches(members, adventures);
  for (const r of [...everyone, ...someStretch]) {
    assert.equal(r.min, Math.min(...r.scores));
    if (r.scores[0] !== r.scores[1]) assert.equal(r.weakest, 1);
  }
});

test("group: high average can't hide a low member (floor is the minimum)", () => {
  const { floor, average } = groupFloor([{ name: "A", ace: flat(5) }, { name: "B", ace: flat(5) }, { name: "C", ace: withAxis(5, "water", 1) }]);
  assert.equal(floor.water, 1);
  assert.ok(average.water > 3);
});

test("group: identical members match exactly like one person", () => {
  const solo = groupMatches([{ name: "A", ace: flat(3) }], adventures);
  const trio = groupMatches([{ name: "A", ace: flat(3) }, { name: "B", ace: flat(3) }, { name: "C", ace: flat(3) }], adventures);
  assert.deepEqual(trio.everyone.map((r) => r.adventure.slug), solo.everyone.map((r) => r.adventure.slug));
});

test("group links: bad entries are dropped, the cap holds, names are kept short", () => {
  const ok = "Asha~34232323~k3x9ab";
  assert.equal(decodeMembers(`${ok},Bad~123,Zero~00000000`).length, 1);
  assert.equal(decodeMembers(Array(12).fill(ok).join(",")).length, 8);
  assert.ok(decodeMembers(`${"x".repeat(60)}~11111111`)[0].name.length <= 24);
  assert.deepEqual(decodeMembers(null), []);
});

// ── XP tiers ────────────────────────────────────────────────────────────────

const maxOf = (keep: (a: (typeof XP_ACTIONS)[number]) => boolean) => xpFor(Object.fromEntries(XP_ACTIONS.filter(keep).map((a) => [a, 999])) as XPCounts);
const inGroup = (...g: XPGroup[]) => maxOf((a) => g.includes(XP[a].group));

test("XP: tiers ascend, caps hold, and there are many ways to the top but no single one", () => {
  for (let i = 1; i < XP_TIERS.length; i++) assert.ok(XP_TIERS[i].minXP > XP_TIERS[i - 1].minXP);
  assert.equal(maxOf(() => true), ALL_XP);
  assert.equal(xpFor({ review: 50 }), 2250);
  assert.equal(xpFor({ mate: 2, story: 1 }), 600);
  assert.equal(xpFor({}), 0);
  const expeditioner = XP_TIERS[4].minXP;
  assert.ok(maxOf((a) => a === "trip_log") < expeditioner, "ticking trips");
  assert.ok(maxOf((a) => ["mate", "invite", "group_trip", "challenge", "comment", "cheer"].includes(a)) < expeditioner, "sociable, but never gone anywhere");
  assert.ok(inGroup("first", "trail", "community") >= TOP_XP, "reachable without Trail Mates");
  assert.ok(ALL_XP > TOP_XP * 1.4);
  assert.equal(getXpTier(0).name, XP_TIERS[0].name);
  assert.equal(getProgressPct(TOP_XP), 100);
  assert.equal(getProgressPct(TOP_XP + 500), 100);
});

test("XP: levels never got harder, and nobody has less than under the scale before, however much they've done", () => {
  [0, 300, 800, 1800, 3500, 5200, 7000, 9000].forEach((old, i) => assert.ok(XP_TIERS[i].minXP <= old, XP_TIERS[i].name));
  // [xp, cap] on 30 December 2026, before the scale went up
  const old = { ace_complete: [300, 1], wishlist: [100, 1], trip_log: [150, 20], review: [100, 20], photo: [50, 30], full_story: [50, 15], story: [250, 6],
    mate: [100, 10], invite: [150, 5], together: [100, 10], group_trip: [100, 5], challenge: [50, 4], ask_me: [25, 4], comment: [10, 30], cheer: [10, 50] };
  for (const [a, [xp, cap]] of Object.entries(old)) for (let n = 0; n <= 60; n++) assert.ok(xpFor({ [a]: n }) >= Math.min(n, cap) * xp, `${a} × ${n}`);
});

test("XP: the top level is about ten well-documented trips, two stories and some company", () => {
  const trips = (n: number) => ({ trip_log: n, review: n, photo: n * 3, full_story: n });
  const start = { ace_complete: 1, wishlist: 1 };
  assert.equal(getXpTier(xpFor({ ...start, ...trips(1) })).name, "Rover");
  assert.equal(getXpTier(xpFor({ ...start, ...trips(5), story: 1, mate: 3, comment: 10, cheer: 10 })).name, "Expeditioner");
  assert.ok(xpFor({ ...start, ...trips(10), story: 2, mate: 5, together: 1, comment: 10, cheer: 15 }) >= TOP_XP);
  assert.ok(xpFor({ ...start, ...trips(12), story: 2 }) >= TOP_XP, "on your own");
  assert.ok(xpFor({ ...start, ...trips(6), story: 1, mate: 5 }) < TOP_XP, "still something to climb");
});

test("badges: every one can be earned today, except those waiting for more water adventures", () => {
  const waiting = ["avatar-state", "little-mermaid", "one-above-all"];
  const every = getAchievements(TOP_XP, {
    completed: 64, reviews: 64, photos: 200, stories: 9, wishlisted: 20, full: 64, mates: 20, together: 9, groupTrips: 5, challenges: 5, invites: 9, cheers: 200, comments: 50, asks: 9,
    trips: adventures.map((a, i) => ({ slug: a.slug, date: `2015-0${1 + (i % 2) * 6}-15` })), wishedAgain: [adventures[0].slug], loggedAt: ["2026-01-01T20:00:00Z"],
  }).map((b) => b.id);
  assert.deepEqual(ALL_BADGES.map((b) => b.id).filter((id) => !every.includes(id) && !waiting.includes(id)), []);
  for (const b of ALL_BADGES) assert.ok(b.id === "little-mermaid" || !badgeProgress(b.id)!.hint.includes("coming soon"), b.name);
});

test("wishlist badges stay when the list empties, and the others don't come from having been given", () => {
  const ids = (given: string[]) => getAchievements(0, { wishlisted: 0, given }).map((b) => b.id).sort();
  assert.deepEqual(ids(["window-shopper"]), ["window-shopper"]);
  assert.deepEqual(ids(["dream-collector", "groundhog-day"]), ["dream-collector", "groundhog-day", "window-shopper"]);
  assert.deepEqual(ids(["first-blood", "indiana-jones"]), []);
});

test("XP news: only what's new, only up to the cap, and nothing for something taken away", () => {
  assert.deepEqual(gainsSince({ mate: 1 }, { mate: 3, review: 1 }), [{ action: "review", n: 1, xp: 150 }, { action: "mate", n: 2, xp: 200 }]);
  assert.deepEqual(gainsSince({ mate: 10 }, { mate: 12 }), []);
  assert.deepEqual(gainsSince({ photo: 3 }, { photo: 1 }), []);
});

test("next steps: first steps first, nothing that needs a trip before there is one, nothing finished", () => {
  assert.deepEqual(nextWays({}), ["ace_complete", "wishlist", "story"]);
  const fresh = nextWays({ ace_complete: 1, wishlist: 1 }, 20);
  for (const a of ["review", "photo", "ask_me", "together", "cheer"]) assert.ok(!fresh.includes(a as never), a);
  assert.ok(nextWays({ trip_log: 1 }, 20).includes("review"));
  assert.ok(!nextWays({ mate: 10 }, 20).includes("mate"));
});

test("Trail Mates badges: each has its count, and the big one takes four of the six", () => {
  const has = (e: Parameters<typeof getAchievements>[1]) => getAchievements(0, e).map((b) => b.id);
  assert.deepEqual(has({ mates: 1 }), ["first-mate"]);
  assert.deepEqual(has({ together: 1, groupTrips: 1, challenges: 1, invites: 1, full: 1 }).sort(), ["full-story", "game-on", "out-of-the-chat", "plus-one", "shared-summit"]);
  assert.ok(!has({ mates: 10, together: 5, invites: 5 }).includes("fellowship"));
  assert.ok(has({ mates: 10, together: 5, invites: 5, cheers: 25 }).includes("fellowship"));
});

test("getting likes: badges at 1, 10, 25 and 100, and a next step once there's something to like", () => {
  const has = (cheers: number) => getAchievements(0, { cheers }).map((b) => b.id).sort();
  assert.deepEqual(has(0), []);
  assert.deepEqual(has(1), ["first-fan"]);
  assert.deepEqual(has(10), ["first-fan", "warm-reception"]);
  assert.deepEqual(has(25), ["crowd-favourite", "first-fan", "warm-reception"]);
  assert.deepEqual(has(100), ["crowd-favourite", "first-fan", "trail-famous", "warm-reception"]);
  const done = { ace_complete: 1, wishlist: 1 };
  assert.ok(!nextWays({ ...done, trip_log: 1 }, 20).includes("cheer"));
  for (const a of ["photo", "review", "story"]) assert.ok(nextWays({ ...done, [a]: 1 }, 20).includes("cheer"), a);
  assert.ok(!nextWays({ ...done, photo: 1, cheer: XP.cheer.cap }, 20).includes("cheer"));
  // Liking other people's things pays nothing
  assert.ok(!XP_ACTIONS.some((a) => /^like/i.test(XP[a].how)));
});

test("badges: ids and names are unique, and the renamed ones kept their ids", () => {
  const ids = ALL_BADGES.map((b) => b.id);
  const names = ALL_BADGES.map((b) => b.name);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(names).size, names.length);
  for (const id of ["over-9000", "first-blood", "dora-explorer", "indiana-jones", "run-forrest-run"]) assert.ok(ids.includes(id), id);
  assert.equal(ALL_BADGES.find((b) => b.id === "over-9000")!.name, "Over 9000 Club");
});

test("a published story earns its badge, three earn the next, and the other counts don't", () => {
  const has = (stories: number) => getAchievements(0, { stories, reviews: 0 }).map((b) => b.id);
  assert.deepEqual(has(0), []);
  assert.deepEqual(has(1), ["once-upon-a-time"]);
  assert.deepEqual(has(3).sort(), ["once-upon-a-time", "red-book"]);
  assert.deepEqual(badgeProgress("red-book", 0, { stories: 1 }), { hint: "Get 3 stories published", have: 1, need: 3 });
});

test("XP levels are the eight from the brief, Drifter to Immortal, and Immortal is the maximum", () => {
  assert.deepEqual(XP_TIERS.map((t) => t.name), ["Drifter", "Wanderer", "Rover", "Rambler", "Expeditioner", "Summiteer", "Legend", "Immortal"]);
  assert.equal(XP_TIERS[0].minXP, 0);
  assert.equal(XP_TIERS[XP_TIERS.length - 1].minXP, TOP_XP);
  assert.equal(getXpTier(TOP_XP).name, "Immortal");
  assert.equal(getXpTier(TOP_XP - 1).name, "Legend");
});

// The rule from the 22 Nov audit: never Ready unless every need is met
test("Ready only when every need is met, on every adventure", () => {
  for (const a of adventures) {
    const req = getACE(a);
    for (const ax of AXES) {
      if (req[ax] < 1) continue;
      const exact = Object.fromEntries(AXES.map((k) => [k, req[k] || 1])) as unknown as ACE;
      assert.equal(bucketFor(computeMatchScore(exact, req)).key, "ready", `${a.slug} exact match`);
      if (req[ax] < 2) continue;
      const oneShort = { ...exact, [ax]: req[ax] - 1 };
      assert.equal(bucketFor(computeMatchScore(oneShort, req)).key, "stretch", `${a.slug} ${ax} one short`);
    }
  }
});

test("two capabilities one short, or one two short, is Not yet", () => {
  for (const a of adventures) {
    const req = getACE(a);
    const needed = AXES.filter((ax) => req[ax] >= 2);
    const base = Object.fromEntries(AXES.map((k) => [k, req[k] || 1])) as unknown as ACE;
    if (needed.length >= 2) {
      const two = { ...base, [needed[0]]: req[needed[0]] - 1, [needed[1]]: req[needed[1]] - 1 };
      assert.equal(bucketFor(computeMatchScore(two, req)).key, "not-yet", `${a.slug} two short`);
    }
    const big = AXES.find((ax) => req[ax] >= 3);
    if (big) assert.equal(bucketFor(computeMatchScore({ ...base, [big]: req[big] - 2 }, req)).key, "not-yet", `${a.slug} ${big} two short`);
  }
});

test("the audit case: an all-1 beginner is not Ready for Doodhpathri (7 days, 6-7 hours a day)", () => {
  const d = adventures.find((a) => a.slug === "doodhpathri")!;
  assert.notEqual(bucketFor(computeMatchScore(flat(1), getACE(d))).key, "ready");
});
