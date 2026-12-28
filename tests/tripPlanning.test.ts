// The dates and prices tools on a trek page: price breakdown, seats, leave, weekly prices, sharing, alerts.
import { test } from "node:test";
import assert from "node:assert/strict";
import operatorOffers from "../src/lib/operatorOffers.json";
import { fullTripCost, priceParts, spotShare, type OperatorOffer } from "../src/lib/operatorOffer";
import { cheapestByWeek, leaveFor, priceChange, seatsLeft, whatsappBatch } from "../src/lib/tripPlanning";
import { snapshot, tripNews, type Offers } from "../src/lib/tripAlerts";

const offers = operatorOffers as unknown as Record<string, Record<string, OperatorOffer>>;

test("every price breakdown adds up to the price the page shows", () => {
  let n = 0;
  for (const [slug, ops] of Object.entries(offers)) for (const [name, o] of Object.entries(ops)) {
    const p = priceParts(o);
    if (!p) continue;
    n++;
    assert.equal(p.parts.reduce((s, x) => s + x.amount, 0), p.total, `${slug} ${name}`);
    assert.equal(p.total, Math.round(fullTripCost(o)!), `${slug} ${name}`);
    assert.ok(p.parts.every((x) => x.amount > 0), `${slug} ${name}`);
  }
  assert.ok(n > 50);
});

test("seats show only while fresh, and few seats say so", () => {
  assert.deepEqual(seatsLeft(3, "2026-12-28", "2026-12-28"), { few: true, text: "Only 3 seats left" });
  assert.deepEqual(seatsLeft(1, "2026-12-27", "2026-12-28"), { few: true, text: "Only 1 seat left" });
  assert.equal(seatsLeft(9, "2026-12-26", "2026-12-28")?.text, "9 seats left");
  assert.equal(seatsLeft(3, "2026-12-20", "2026-12-28"), undefined);
  assert.equal(seatsLeft(undefined, "2026-12-28", "2026-12-28"), undefined);
});

test("leave counts the travel days and only Monday to Friday", () => {
  // Sat 9 Jan, 5 days: Fri 8 to Thu 14 with a day each way
  assert.deepEqual(leaveFor("2027-01-09", 5, 1), { leave: "2027-01-08", back: "2027-01-14", weekdays: 5 });
  assert.deepEqual(leaveFor("2027-01-09", 2, 0), { leave: "2027-01-09", back: "2027-01-10", weekdays: 0 });
});

test("the cheapest start each week, Monday to Sunday", () => {
  const w = cheapestByWeek([{ date: "2027-01-10", price: 100 }, { date: "2027-01-04", price: 120 }, { date: "2027-01-11", price: 90 }, { date: "2027-01-12" }]);
  assert.deepEqual(w.map((x) => [x.week, x.best.date, x.best.price, x.count]), [["2027-01-04", "2027-01-10", 100, 2], ["2027-01-11", "2027-01-11", 90, 1]]);
});

test("a shared batch names the trek, date and price, and links back to that date", () => {
  const url = whatsappBatch({ trek: "Kedarkantha Trek", operator: "Bikat Adventures", date: "2027-01-09", days: 5, price: 12475, seats: "9 seats left", pageUrl: "https://x.test/experiences/kedarkantha-trek" });
  const text = decodeURIComponent(url.split("text=")[1]);
  assert.match(text, /\*Kedarkantha Trek\* with Bikat Adventures\nStarts .*9 Jan.*2027, 5 days\n₹12,475 per person, 9 seats left\nhttps:\/\/x\.test\/experiences\/kedarkantha-trek\?date=2027-01-09#dates$/);
});

test("alerts: price, closing, reopening and few seats are news; no change is not", () => {
  const today = "2026-12-28", date = "2027-01-09";
  const op = (o: object): Offers => ({ Bikat: { ...offers["kedarkantha-trek"]["Bikat Adventures"], checkedAt: today, departures: [date, "2027-01-23"], seats: { [date]: 9 }, ...o } as OperatorOffer });
  const a = snapshot(op({}), today, date), all = snapshot(op({}), today);
  assert.deepEqual(tripNews(a, a, date), []);
  assert.deepEqual(tripNews(all, all), []);
  assert.match(tripNews(a, snapshot(op({ departures: [] }), today, date), date)[0], /no longer has places on 9 Jan/);
  assert.match(tripNews(snapshot(op({ departures: [] }), today, date), a, date)[0], /has places on 9 Jan again/);
  assert.match(tripNews(a, snapshot(op({ seats: { [date]: 2 } }), today, date), date)[0], /5 or fewer seats left/);
  assert.match(tripNews(all, snapshot(op({ feeTotal: 10975 }), today))[0], /₹12,475 to ₹13,475/);
  assert.match(tripNews(all, snapshot(op({ departures: [date, "2027-01-23", "2027-01-30"] }), today))[0], /added 30 Jan/);
  // Dates that have simply gone by are not news
  assert.deepEqual(tripNews(all, snapshot(op({ departures: ["2027-01-23"] }), "2027-01-10")), []);
});

test("price moves are given as a percentage", () => {
  assert.equal(priceChange(12475, 12895), "up 3.4%");
  assert.equal(priceChange(10000, 9000), "down 10%");
  assert.equal(priceChange(100000, 100001), "up less than 0.1%");
  assert.equal(priceChange(9500, 9500), undefined);
  assert.equal(priceChange(undefined, 9500), undefined);
});

test("a jeep paid on the spot is shown as each trekker's share, and never added to the total", () => {
  const jeep = { legs: [{ route: "New Jalpaiguri to Jaubhari", fare: 4500 }, { route: "Sepi to New Jalpaiguri", fare: 7000 }], sharedBy: [5, 6] as [number, number] };
  const plain = { ...offers["sandakphu-phalut-trek"]["Bikat Adventures"], spotTransport: undefined };
  const o: OperatorOffer = { ...plain, spotTransport: jeep };
  assert.equal(spotShare(o), "₹1,900–2,300");
  assert.equal(fullTripCost(o), fullTripCost(plain));
  assert.equal(spotShare({ ...o, addOns: { transport: 2500 } }), undefined);
  assert.equal(spotShare(plain), undefined);
});
