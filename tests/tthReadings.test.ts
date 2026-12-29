// Trek The Himalayas readings made by hand or by Claude: what is saved, and what needs a second look.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyReading, due } from "../scripts/operators/tth-readings.mjs";

const today = "2026-12-29";
const prev = { feeBase: 11250, gstRate: 0.05, days: 6, included: ["Meals"], addOns: { transport: 2600 }, departures: ["2027-01-03", "2027-01-08", "2027-01-09", "2027-01-10", "2027-01-11"], checkedAt: "2026-11-12" };
const batches = [["2027-01-03", "6 Seats Left • Filling Fast"], ["2027-01-08", "Open"], ["2027-01-09", "Full"], ["2027-01-10", "Open Senior Citizen Only"], ["2026-12-28", "Open"]].map(([start, status]) => ({ start, status }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = (o: object = {}): any => (applyReading as any)(prev, { fee: 11250, gstPercent: 5, days: 6, batches, ...o }, today);

test("a reading keeps open batches and seats, and leaves the rest of the offer alone", () => {
  const { offer } = read();
  assert.deepEqual(offer.departures, ["2027-01-03", "2027-01-08"]);
  assert.deepEqual(offer.seats, { "2027-01-03": 6 });
  assert.deepEqual([offer.feeTotal, offer.checkedAt, offer.included, offer.addOns], [11813, today, ["Meals"], { transport: 2600 }]);
});

test("odd readings are held until a second look, and wild ones regardless", () => {
  assert.match(read({ fee: 11750 }).hold[0], /second look/);
  assert.equal(read({ fee: 11750, confirmed: true }).offer.feeBase, 11750);
  assert.match(read({ batches: [] }).hold[0], /second look/);
  assert.match(read({ fee: 1125, confirmed: true }).hold[0], /fee moved/);
  assert.ok(read({ fee: undefined }).hold);
  assert.ok(read({ batches: [{ start: "2027-02-30", status: "Open" }] }).hold);
  assert.ok(read({ batches: undefined }).hold);
  // A stored copy keeps its own date, and an old one is never passed off as fresh
  assert.equal(read({ copyDate: "2026-12-28" }).offer.checkedAt, "2026-12-28");
  assert.match(read({ copyDate: "2026-10-26", confirmed: true }).hold[0], /too old/);
});

test("the ones due: some leaving soon, the rest read longest ago, none read today", () => {
  const list = due({ brahmatal: { checkedAt: "2026-12-27", departures: ["2027-01-03"] }, "kuari-pass": { checkedAt: today, departures: ["2027-01-03"] }, goechala: { checkedAt: "2026-11-12", departures: ["2027-03-19"] } }, today, 100);
  assert.equal(list[0], "brahmatal");
  assert.equal(list.includes("kuari-pass"), false);
  // One that was tried and couldn't be read goes behind the ones that weren't
  const old = Object.fromEntries(["goechala", "har-ki-dun"].map((s) => [s, { checkedAt: "2026-11-12", departures: ["2027-03-19"] }]));
  const order = due(old, today, 100, { goechala: "2026-12-28" });
  assert.ok(order.indexOf("har-ki-dun") < order.indexOf("goechala"));
});
