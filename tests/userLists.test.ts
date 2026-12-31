import { test } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { changedSlugs, pastDay, tripsOf, wishedAgain, wishesOf } from "../src/lib/userLists";
import { statesOf } from "../src/lib/utils";

/** A database that answers every question the same way */
const answering = (answer: { data: unknown; error: { message: string } | null }) => {
  const q = { select: () => q, eq: () => q, order: () => q, then: (ok: (a: typeof answer) => void) => ok(answer) };
  return { from: () => q } as unknown as SupabaseClient;
};

test("a list that couldn't be read is an error, never empty", async () => {
  const down = answering({ data: null, error: { message: "down" } });
  await assert.rejects(tripsOf(down, "x"), /down/);
  await assert.rejects(wishesOf(down, "x"), /down/);
});

test("trips come back with the day they were done", async () => {
  const db = answering({ data: [{ slug: "a", done_on: "2025-05-01", logged_at: null }, { slug: "b", done_on: "2024-05-01", logged_at: "2026-01-01T00:00:00Z" }], error: null });
  assert.deepEqual(await tripsOf(db, "x"), [{ slug: "a", date: "2025-05-01" }, { slug: "b", date: "2024-05-01", at: "2026-01-01T00:00:00Z" }]);
});

test("a trip's day is a real one that has happened", () => {
  assert.equal(pastDay("2024-02-29", "2026-12-30"), "2024-02-29");
  assert.equal(pastDay("2026-12-30", "2026-12-30"), "2026-12-30");
  for (const bad of ["2026-12-31", "2025-02-29", "0202-01-01", "soon", "", undefined, 5]) assert.equal(pastDay(bad, "2026-12-30"), undefined);
});

test("a trip across two states counts as both, not as a third", () => {
  assert.deepEqual(statesOf("Himachal Pradesh / Ladakh"), ["Himachal Pradesh", "Ladakh"]);
  assert.deepEqual(statesOf("Sikkim"), ["Sikkim"]);
});

test("adding and removing keeps everything else", () => {
  assert.deepEqual(changedSlugs(["a", "b"], ["c", "a"]), ["a", "b", "c"]);
  assert.deepEqual(changedSlugs(["a", "b", "c"], [], ["b"]), ["a", "c"]);
  assert.deepEqual(changedSlugs(["a"], ["a"], ["a"]), ["a"]);
});

test("only an adventure saved after doing it counts as wished for again", () => {
  const trips = [{ slug: "a", date: "2026-05-01", at: "2026-05-02T10:00:00+00:00" }, { slug: "old", date: "2020-05-01" }];
  assert.deepEqual(wishedAgain([
    { slug: "a", at: "2026-04-01T10:00:00+00:00" }, { slug: "old", at: "2026-04-01T10:00:00+00:00" }, { slug: "new", at: "2026-06-01T10:00:00+00:00" },
  ], trips), ["old"]);
  assert.deepEqual(wishedAgain([{ slug: "a", at: "2026-05-03T10:00:00+00:00" }], trips), ["a"]);
});
