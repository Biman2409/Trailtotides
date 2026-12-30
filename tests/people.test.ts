import { test } from "node:test";
import assert from "node:assert/strict";
import { accessFor, askOutcome, isAdult, relationOf, type MateRow } from "../src/lib/people";

const row = (x: Partial<MateRow> = {}): MateRow => ({ id: "r", requester_id: "ann", addressee_id: "bob", status: "pending", withdrawn: false, note: "", created_at: "2026-12-01T00:00:00Z", responded_at: null, ...x });

test("private profiles are hidden from everyone else, mates included", () => {
  for (const r of ["none", "sent", "received", "mates"] as const) assert.equal(accessFor("private", r), "hidden");
  assert.equal(accessFor("private", "self"), "full");
});

test("a mates-only profile shows a card until you're mates", () => {
  for (const r of ["none", "sent", "received"] as const) assert.equal(accessFor("mates", r), "card");
  assert.equal(accessFor("mates", "mates"), "full");
  assert.equal(accessFor("public", "none"), "full");
});

test("being declined is never revealed to the person who asked", () => {
  const declined = row({ status: "declined", responded_at: "2026-12-02T00:00:00Z" });
  assert.equal(relationOf(declined, "ann"), relationOf(row(), "ann"));
  assert.equal(relationOf(declined, "bob"), "none");
  assert.equal(relationOf({ ...declined, withdrawn: true }, "ann"), "none");
});

test("asking again after being declined stays quiet for 30 days", () => {
  const declined = row({ status: "declined", responded_at: "2026-12-02T00:00:00Z" });
  assert.equal(askOutcome(declined, "ann", Date.parse("2026-12-20T00:00:00Z")), "quiet");
  assert.equal(askOutcome(declined, "ann", Date.parse("2027-01-05T00:00:00Z")), "restart");
  assert.equal(askOutcome(declined, "bob"), "restart");
});

test("asking someone who already asked you makes you mates", () => {
  assert.equal(askOutcome(row(), "bob"), "accept");
  assert.equal(askOutcome(row(), "ann"), "already");
  assert.equal(askOutcome(null, "ann"), "new");
});

test("only the server's own record counts as confirming 18 or over", () => {
  assert.equal(isAdult({ app_metadata: { adult_confirmed_at: "2026-12-30T00:00:00Z" } }), true);
  assert.equal(isAdult({ app_metadata: { adult_confirmed_at: true } }), false);
  assert.equal(isAdult({ app_metadata: {}, user_metadata: { adult_confirmed_at: "2026-12-30T00:00:00Z" } } as never), false);
  assert.equal(isAdult(null), false);
});
