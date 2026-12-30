import { test } from "node:test";
import assert from "node:assert/strict";
import { mixWriters, storySlug, tagsFor } from "../src/lib/storyText";
import { fitWithin } from "../src/lib/smallerPhoto";

test("a story's web address reads like its title", () => {
  assert.equal(storySlug("I wish there's more"), "i-wish-theres-more");
  assert.equal(storySlug("Don’t look down!"), "dont-look-down");
  assert.equal(storySlug("  Café at 5,000 m  "), "cafe-at-5-000-m");
  assert.equal(storySlug("हिमालय"), "");
  assert.ok(!storySlug("word ".repeat(40)).endsWith("-"));
});

test("a story can't take the address of a page", () => {
  assert.equal(storySlug("Submit"), "submit-story");
  assert.equal(storySlug("Submit!"), "submit-story");
});

test("hashtags match whole words, with the activity and place first", () => {
  assert.deepEqual(tagsFor("Motorcycling solo to the coast", "Ladakh", "Motorcycling"), ["Motorcycling", "Ladakh", "Solo", "Coast"]);
  assert.deepEqual(tagsFor("A roller coaster of a week", "Nepal", "Trekking"), ["Trekking", "Nepal"]);
});

test("photos shrink to fit, keep their shape and never grow", () => {
  assert.deepEqual(fitWithin(8000, 6000, 2400), { width: 2400, height: 1800 });
  assert.deepEqual(fitWithin(3000, 6000, 2400), { width: 1200, height: 2400 });
  assert.deepEqual(fitWithin(800, 600, 2400), { width: 800, height: 600 });
});

test("the home page shows a story from each writer before a second from anyone", () => {
  const s = (id: string, author: string, submittedBy?: string) => ({ id, author, submittedBy });
  const all = [s("a1", "A", "u1"), s("a2", "A", "u1"), s("a3", "A.", "u1"), s("n1", "N", "u2")];
  assert.deepEqual(mixWriters(all, 3).map((x) => x.id), ["a1", "n1", "a2"]);
  assert.deepEqual(mixWriters(all.slice(0, 3), 3).map((x) => x.id), ["a1", "a2", "a3"]);
  assert.deepEqual(mixWriters([s("b", "B"), s("b2", "B"), s("c", "C")], 2).map((x) => x.id), ["b", "c"]);
});
