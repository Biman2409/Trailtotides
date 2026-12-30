import { test } from "node:test";
import assert from "node:assert/strict";
import { bestDate, countdown, daysLong, offerable, phaseOf } from "../src/lib/trips";
import { challengeLine, endChoices, progress, type Racer } from "../src/lib/challenges";
import { tripOf } from "../src/lib/tripsServer";
import { groupLine } from "../src/lib/mates";
import { mateEmail } from "../src/lib/email";
import { adventures } from "../src/lib/data";

test("how long a trip is comes from its page", () => {
  assert.equal(daysLong("9 days"), 9);
  assert.equal(daysLong("2–3 days"), 3);
  assert.equal(daysLong("Half a day"), 1);
  assert.ok(adventures.every((a) => daysLong(a.durationDays) >= 1 && daysLong(a.durationDays) < 60));
});

test("a trip is ahead, under way, then over", () => {
  assert.deepEqual(phaseOf("2027-03-01", 5, "2027-02-27"), { at: "before", days: 2 });
  assert.deepEqual(phaseOf("2027-03-01", 5, "2027-03-01"), { at: "during", day: 1 });
  assert.deepEqual(phaseOf("2027-03-01", 5, "2027-03-05"), { at: "during", day: 5 });
  assert.deepEqual(phaseOf("2027-03-01", 5, "2027-03-06"), { at: "after" });
  assert.equal(countdown({ at: "before", days: 1 }), "Tomorrow");
  assert.equal(countdown({ at: "before", days: 23 }), "23 days to go");
  assert.equal(countdown({ at: "during", day: 1 }), "Starts today");
});

test("only real days from today to two years out can be offered", () => {
  assert.equal(offerable("2026-12-30", "2026-12-30"), true);
  assert.equal(offerable("2026-12-29", "2026-12-30"), false);
  assert.equal(offerable("2027-02-30", "2026-12-30"), false);
  assert.equal(offerable("2029-06-01", "2026-12-30"), false);
  assert.equal(offerable("soon", "2026-12-30"), false);
});

test("the best day is the one most can make, then the earliest", () => {
  assert.equal(bestDate([{ day: "2027-03-08", yes: ["a", "b"] }, { day: "2027-03-01", yes: ["a", "b"] }, { day: "2027-02-01", yes: ["a"] }])?.day, "2027-03-01");
  assert.equal(bestDate([]), null);
});

test("a group's trip needs an adventure and a day", () => {
  assert.equal(tripOf({ trip_slug: "triund", trip_start: null }, "2026-12-30"), null);
  assert.equal(tripOf({ trip_slug: "gone-from-the-site", trip_start: "2027-01-01" }, "2026-12-30"), null);
  const t = tripOf({ trip_slug: "triund", trip_start: "2027-01-09" }, "2026-12-30")!;
  assert.equal(t.when, "10 days to go");
  assert.equal(groupLine({ people: [], lead: null, picks: 0, trip: { ...t, over: false } }), `${t.name}: 10 days to go`);
});

test("a challenge counts each adventure once, within its dates", () => {
  const log = [{ slug: "a", date: "2027-01-01" }, { slug: "a", date: "2027-01-05" }, { slug: "b", date: "2026-12-31" }, { slug: "c", date: "2027-03-31" }, { slug: "d", date: "2027-04-01" }];
  assert.equal(progress(log, { starts: "2027-01-01", ends: "2027-03-31" }), 2);
  for (const today of ["2026-12-30", "2027-01-31", "2027-02-28", "2027-11-30"]) {
    const c = endChoices(today);
    assert.ok(c.length >= 2 && c.every((x) => x.day > today), today);
  }
});

test("a challenge says who's ahead", () => {
  const r = (name: string, done: number, me = false): Racer => ({ name, done, me, username: name, avatarId: null, avatarUrl: null });
  const say = (people: Racer[], over = false) => challengeLine({ goal: 3, people, over, waiting: 0 });
  assert.equal(say([r("Ann Lee", 0), r("Bo", 0, true)]), "All square at the trailhead.");
  assert.equal(say([r("Ann Lee", 2), r("Bo", 1, true)]), "Ann's ahead with 2.");
  assert.equal(say([r("Ann Lee", 1), r("Bo", 2, true)]), "You're ahead with 2.");
  assert.equal(say([r("Ann Lee", 1), r("Bo", 1, true)]), "Neck and neck on 1.");
  assert.equal(say([r("Ann Lee", 3), r("Bo", 1, true)]), "Ann made it already.");
  assert.match(say([r("Ann Lee", 3), r("Bo", 4, true)]), /^Everyone made it/);
});

test("emails say who, never what, and a name can't add markup or lines", () => {
  const m = mateEmail({ kind: "message", hello: "Bo", from: "Ann\r\nBcc: x@y.z <b>hi</b>", username: "ann_w" });
  assert.ok(!/[\r\n]/.test(m.subject));
  assert.ok(!m.html.includes("<b>hi</b>"));
  assert.match(m.html, /trail-mates\/chat\/ann_w/);
  assert.match(m.html, /settings#privacy/);
  assert.match(mateEmail({ kind: "invite", hello: "Bo", from: "Ann", username: "ann", group: { name: "Crew", code: "aabbccddeeff" } }).subject, /Ann asked you to join Crew/);
});
