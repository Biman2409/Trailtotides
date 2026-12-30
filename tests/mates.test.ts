import { test } from "node:test";
import assert from "node:assert/strict";
import { askHref, chatHref, groupPhotos, monthChoices, monthLabel, newsText, preview, thisMonth } from "../src/lib/mates";
import { adventureCard, canSee, isAdventure, type Circle } from "../src/lib/matesServer";

const circle = (x: Partial<Circle> = {}): Circle => ({ me: "me", mates: new Set(), blocked: new Set(), open: new Map(), ...x });

test("what someone does is seen only by those who can open their profile", () => {
  assert.equal(canSee(circle(), "ann"), false, "private");
  assert.equal(canSee(circle({ mates: new Set(["ann"]) }), "ann"), false, "private, even to a mate");
  assert.equal(canSee(circle({ open: new Map([["ann", "mates"]]) }), "ann"), false, "mates only, and you aren't");
  assert.equal(canSee(circle({ open: new Map([["ann", "mates"]]), mates: new Set(["ann"]) }), "ann"), true);
  assert.equal(canSee(circle({ open: new Map([["ann", "public"]]) }), "ann"), true);
  assert.equal(canSee(circle({ open: new Map([["ann", "public"]]), blocked: new Set(["ann"]) }), "ann"), false, "blocked");
  assert.equal(canSee(circle(), "me"), true);
});

test("months run from this one, across the new year", () => {
  const now = new Date("2026-12-30T20:00:00Z"), all = monthChoices(now);
  assert.equal(thisMonth(now), "2026-12-01");
  assert.deepEqual(all.slice(0, 3), ["2026-12-01", "2027-01-01", "2027-02-01"]);
  assert.equal(all.length, 18);
  assert.equal(new Set(all).size, 18);
  assert.equal(monthLabel("2027-02-01"), "February 2027");
});

test("photos of one trek shared the same day are one item", () => {
  const p = (user_id: string, slug: string, created_at: string) => ({ user_id, slug, created_at });
  const g = groupPhotos([p("a", "k", "2026-12-30T10:00:00Z"), p("a", "k", "2026-12-30T09:00:00Z"), p("b", "k", "2026-12-30T09:00:00Z"), p("a", "z", "2026-12-30T08:00:00Z"), p("a", "k", "2026-12-20T09:00:00Z")]);
  assert.deepEqual(g.map((x) => x.length), [2, 1, 1, 1]);
});

test("the chat list says what the last message was", () => {
  assert.equal(preview("text", "See you\n there ", true), "You: See you there");
  assert.equal(preview("adventure", "", false), "Shared an adventure");
  assert.equal(preview("group", "", true), "You: Started a plan");
});

test("news reads well with and without an adventure", () => {
  assert.equal(newsText("photo_like", "Kedarkantha Trek"), "liked your photo of Kedarkantha Trek.");
  assert.equal(newsText("kudos", null), "gave you kudos.");
  assert.match(newsText("together_ask", "Kedarkantha Trek"), /Were you there\?$/);
});

test("links and cards", () => {
  assert.equal(chatHref("a_b"), "/trail-mates/chat/a_b");
  assert.equal(askHref("a_b", "kedarkantha-trek", "done"), "/people/a_b?done=kedarkantha-trek");
  assert.equal(isAdventure("kedarkantha-trek"), true);
  assert.equal(isAdventure("nope"), false);
  assert.equal(adventureCard("nope"), undefined);
  assert.ok(adventureCard("kedarkantha-trek")!.image);
});
