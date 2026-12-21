// The small shared formatters every page uses.
// Run: npm test   (node --test with tests/register.mjs, no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";
import { inr, possessive } from "../src/lib/utils";
import { SITE_URL } from "../src/lib/site";

test("inr writes rupees the Indian way and rounds to whole rupees", () => {
  assert.equal(inr(125000), "₹1,25,000");
  assert.equal(inr(12474.6), "₹12,475");
  assert.equal(inr(0), "₹0");
});

test("possessive takes just the apostrophe after a final s", () => {
  assert.equal(possessive("Bikat Adventures"), "Bikat Adventures'");
  assert.equal(possessive("Indiahikes"), "Indiahikes'");
  assert.equal(possessive("Trek The Himalayas"), "Trek The Himalayas'");
  assert.equal(possessive("WhiteMagic"), "WhiteMagic's");
});

test("the site address is the www one, with no trailing slash", () => {
  assert.equal(SITE_URL, "https://www.trailtotides.com");
});
