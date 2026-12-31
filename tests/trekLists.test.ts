import { test } from "node:test";
import assert from "node:assert/strict";
import { TREK_LISTS, monthListHref, trekListBySlug } from "@/lib/trekLists";
import { MONTHS } from "@/lib/destinations";
import { maxAltitudeM } from "@/lib/exploreHelpers";
import { GUIDES } from "@/lib/adventurepedia";

test("there's a list for every month, each with enough treks to compare", () => {
  for (const m of MONTHS) {
    const l = trekListBySlug(monthListHref(m).replace("/treks/", ""));
    assert.ok(l, m);
    assert.ok(l.treks.length >= 3, `${m} has ${l.treks.length}`);
    assert.ok(l.treks.every((a) => a.bestMonths.includes(m)));
  }
});

test("addresses and titles are unique, and titles fit a search result", () => {
  assert.equal(new Set(TREK_LISTS.map((l) => l.slug)).size, TREK_LISTS.length);
  assert.equal(new Set(TREK_LISTS.map((l) => l.title)).size, TREK_LISTS.length);
  for (const l of TREK_LISTS) assert.ok(`${l.title} | Trail to Tides`.length <= 61, l.title);
});

test("what the winter pages say about height is true of the treks on them", () => {
  for (const m of ["Dec", "Jan", "Feb"] as const) {
    for (const a of trekListBySlug(monthListHref(m).replace("/treks/", ""))!.treks) assert.ok((maxAltitudeM(a) ?? Infinity) < 4000, a.slug);
  }
});

test("every guide a list points to exists", () => {
  const slugs = new Set(GUIDES.map((g) => g.slug));
  for (const l of TREK_LISTS) for (const g of l.guides) assert.ok(slugs.has(g.slug), g.slug);
});
