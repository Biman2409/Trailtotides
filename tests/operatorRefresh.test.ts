// The automatic operator refresh: what may be read, what may be published, and what is held back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mergeRun, politeFetch, Refused, review, robotsAllows } from "../scripts/operators/collect.mjs";
import { batchList, parse, spotTransport } from "../scripts/operators/bikat.mjs";
import { calendar, parse as parseTth } from "../scripts/operators/tth.mjs";
import { readFeed } from "../scripts/operators/feed.mjs";

const today = "2026-12-28";
const offer = (o: object = {}) => ({ feeBase: 9500, gstRate: 0.05, days: 5, departures: ["2027-01-09", "2027-01-16"], included: ["Meals"], ...o });
// The scripts are plain JavaScript, so their results are read loosely here
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const run = (prev: object, next: object, accept: string[] = []): any => (mergeRun as any)(prev, next, { today, accept });

test("robots.txt: longest rule wins, our own group beats *, wildcards work", () => {
  const txt = "User-agent: *\nAllow: /\nDisallow: /Home/Dashboard\nDisallow: /*.pdf$\n\nUser-agent: GPTBot\nDisallow: /";
  assert.equal(robotsAllows(txt, "/Home/Itinerary/kedarkantha-trek"), true);
  assert.equal(robotsAllows(txt, "/Home/Dashboard"), false);
  assert.equal(robotsAllows(txt, "/a/b.pdf"), false);
  assert.equal(robotsAllows("User-agent: *\nAllow: /\n\nUser-agent: TrailToTidesBot\nDisallow: /", "/x"), false);
  assert.equal(robotsAllows("", "/x"), true);
});

test("a refusal is final; a server error is retried", async () => {
  let n = 0;
  const refuse = (async () => { n++; return new Response("", { status: 429 }); }) as typeof fetch;
  await assert.rejects(politeFetch("https://x.test", { wait: 0, fetchImpl: refuse }), Refused);
  assert.equal(n, 1);
  n = 0;
  const flaky = (async () => new Response("ok", { status: ++n < 3 ? 503 : 200 })) as typeof fetch;
  const r = await politeFetch("https://x.test", { wait: 0, fetchImpl: flaky });
  assert.deepEqual([r.status, r.text, n], [200, "ok", 3]);
});

// Bikat's Kedarkantha batches as their page showed them on 28 Dec 2026
const BATCHES = ["January 2027", "9 Jan - 13 Jan", "( OPEN )", "9 Left", "16 Jan - 20 Jan ( FULL )", "23 Jan - 27 Jan ( OPEN ) 12 Left", "30 Jan - 3 Feb ( OPEN )", "February 2027", "6 Feb - 10 Feb ( OPEN )"];

test("Bikat's batch list: full batches are out and seats are read", () => {
  const b = batchList(BATCHES);
  assert.deepEqual([...b.open], ["2027-01-09", "2027-01-23", "2027-01-30", "2027-02-06"]);
  assert.deepEqual([...b.shut], ["2027-01-16"]);
  assert.deepEqual(b.seats, { "2027-01-09": 9, "2027-01-23": 12 });
});

test("a Bikat page: fee, add-ons, dates and lists, and full beats the picker", () => {
  const html = ["Kedarkantha Trek | Bikat", "BRS 2", "3810 mts", "5 Days", "23 Km", "Max 15", "₹", "9,500", "+ 5% GST", "Sankri to Sankri", "Add ons",
    "+ Rs. 2,500 Transportation (Dehradun to Dehradun)", "+ Rs. 1,400 Backpack offloading", ...BATCHES, "09-01-2027 - 13-01-2027", "16-01-2027 - 20-01-2027",
    "What's Included", "Meals on trek", "Cloakroom facility", "What's Not Included", "Insurance", "Packing List"].map((s) => `<p>${s}</p>`).join("");
  const o = parse(html, "https://x.test");
  assert.deepEqual([o.feeBase, o.gstRate, o.feeTotal, o.days, o.groupSize], [9500, 0.05, 9975, 5, 15]);
  assert.deepEqual(o.addOns, { transport: 2500, offloading: 1400 });
  assert.deepEqual(o.departures, ["2027-01-09", "2027-01-23", "2027-01-30", "2027-02-06"]);
  assert.deepEqual([o.included, o.notIncluded], [["Meals on trek", "Cloakroom facility"], ["Insurance"]]);
});

test("small changes publish, suspicious ones are held", () => {
  assert.deepEqual(review(offer(), offer({ feeBase: 10000 }), today).hold, []);
  for (const bad of [{ feeBase: 950 }, { feeBase: 15000 }, { feeBase: undefined }, { gstRate: undefined }, { gstRate: 0.5 }, { included: [] }, { departures: ["2027-13-40"] }])
    assert.ok(review(offer(), offer(bad), today).hold.length > 0, JSON.stringify(bad));
  assert.deepEqual(review(offer(), offer({ departures: ["2027-01-09"] }), today), { hold: [], notes: ["dates: 0 added, 1 closed or removed"] });
});

test("held and failed treks keep their old offer; a checked one can be accepted", () => {
  const prev = { a: offer({ checkedAt: "2026-12-27" }), b: offer(), c: offer() };
  const r = run(prev, { a: { offer: offer({ feeBase: 99 }) }, b: { error: "HTTP 404" } });
  assert.equal(r.offers.a, prev.a);
  assert.equal(r.offers.b, prev.b);
  assert.equal(r.offers.c, prev.c);
  assert.equal(run({ a: offer() }, { a: { offer: offer({ feeBase: 15000 }) } }, ["a"]).offers.a.feeBase, 15000);
});

test("many pages going wrong at once publishes nothing", () => {
  const keys = ["a", "b", "c", "d", "e", "f"];
  const good = offer({ departures: ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"] });
  const each = (f: (i: number) => object) => Object.fromEntries(keys.map((k, i) => [k, f(i)]));
  const prev = each(() => good);
  assert.match(run(prev, each((i) => (i < 2 ? { error: "HTTP 500" } : { offer: good }))).report.abort, /2 of 6/);
  assert.match(run(prev, each(() => ({ offer: offer({ departures: [] }) }))).report.abort, /24 to 0/);
  assert.equal(run(prev, each(() => ({ offer: good }))).report.abort, null);
});

test("a partner's sheet reads like a website; a mistake stops that trek only", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const feed = (csv: string): any => readFeed(csv, { today, slugs: new Set(["kedarkantha-trek", "brahmatal"]) });
  const o = feed(readFileSync("scripts/operators/feed-template.csv", "utf8"))["kedarkantha-trek"].offer;
  assert.deepEqual([o.feeBase, o.gstRate, o.feeTotal, o.departures, o.seats], [10000, 0.05, 10500, ["2027-02-06"], { "2027-02-06": 8 }]);
  assert.equal(o.included.length, 4);
  const r = feed('trek,start_date,status,seats_left,fee,gst_percent\nkedarkantha-trek,31/02/2027,open,,"₹9,500",5\nbrahmatal,07/02/2027,open,,"₹9,500",5\nnope,,,,1,0');
  assert.match(r["kedarkantha-trek"].error, /not a date/);
  assert.deepEqual(r.brahmatal.offer.departures, ["2027-02-07"]);
  assert.match(r.nope.error, /not an adventure/);
});

test("the live check: refused once means leave them alone; only listed treks can be checked", async () => {
  const { canCheckLive, readLive, cachedLive } = await import("../src/lib/operatorLive");
  assert.equal(canCheckLive("kedarkantha-trek"), true);
  for (const s of ["", "constructor", "../robots.txt", "everest-three-passes"]) assert.equal(canCheckLive(s), false, s);
  let n = 0;
  const page = (async (u: string) => { n++; return new Response(String(u).endsWith("robots.txt") ? "User-agent: *\nAllow: /" : "<p>We are moving house</p>"); }) as typeof fetch;
  // A page with no price on it is never shown as a price
  assert.equal((await readLive("kedarkantha-trek", page)).status, "unsure");
  assert.equal(cachedLive("kedarkantha-trek")?.status, "unsure");
  const refuse = (async () => { n++; return new Response("", { status: 403 }); }) as typeof fetch;
  assert.equal((await readLive("brahmatal", refuse)).status, "unavailable");
  n = 0;
  assert.equal((await readLive("brahmatal", page)).status, "unavailable");
  assert.equal(n, 0);
});

test("Bikat's pay-on-the-spot jeep table: fares by direction, and nothing guessed", () => {
  const table = (rows: string[]) => ["Add ons", "Transportation Cost", "(to be paid on the spot)", ...rows, "Book Now", "Available Batches"];
  // Sandakphu and Deoriatal as their pages showed them on 28 Dec 2026
  assert.deepEqual(spotTransport(table(["NJP to Jaubhari", "Sepi to NJP", "Sumo", "(Shared by 5-6 trekkers)", "Tempo", "(NA)", "₹4500", "₹NA", "₹7000", "₹NA"])),
    { legs: [{ route: "New Jalpaiguri to Jaubhari", fare: 4500 }, { route: "Sepi to New Jalpaiguri", fare: 7000 }], sharedBy: [5, 6] });
  assert.deepEqual(spotTransport(table(["Dehradun to Sari", "Baniyakund to Dehradun", "Sumo", "(Shared by 5-6 trekkers)", "Tempo", "(Shared by 11-12 trekkers)", "₹9000", "₹9500", "₹11000", "₹11500"]))?.legs.map((l: { fare?: number }) => l.fare), [9000, 11000]);
  assert.equal(spotTransport(table(["NJP to Yuksom", "Sumo", "(Shared by 5-6 trekkers)", "₹8000"])), undefined);
  assert.equal(spotTransport(table(["A to B", "B to A", "Sumo", "(Shared by 5-6 trekkers)", "Tempo", "(NA)", "₹NA", "₹NA", "₹NA", "₹NA"])), undefined);
  assert.equal(spotTransport(["Add ons", "Book Now"]), undefined);
});

test("a Trek The Himalayas page: fee, GST, add-ons, and only batches still open", () => {
  const batch = (id: number, date: string, manual: string, auto: string) => `{"departureId":${id},"startDate":"${date}T00:00:00","endDate":"x","mannualStatus":${manual},"autoStatus":${auto}}`;
  const html = `<title>Kedarkantha Trek 2027 | TTH</title><p>+5% GST</p><p>Duration</p><p>6 days</p>
    <script>{"offers":{"@type":"Offer","priceCurrency":"INR","price":11250}
    {"addonName":"Transport","addonDetailsId":1,"baseAmount":"2600","totalAmount":2730,"gstAmount":130,"trekId":1,"details":"Transportation Dehradun to Sankri & return."}
    ${batch(1, "2099-01-05", "null", '"Available"')}${batch(2, "2099-01-06", '"Full"', "null")}${batch(3, "2020-01-01", "null", "null")}</script>
    <h4><b>Cost Inclusions</b></h4><ul><li>Meals on trek</li></ul><h4><b>Cost Exclusions</b></h4><ul><li>Insurance</li></ul><h4>x</h4>`;
  const o = parseTth(html, "https://x.test");
  assert.deepEqual([o.feeBase, o.gstRate, o.days, o.addOns.transport, o.addOnsPlusGst], [11250, 0.05, 6, 2600, true]);
  assert.deepEqual(o.departures, ["2099-01-05"]);
  assert.deepEqual([o.included, o.notIncluded], [["Meals on trek"], ["Insurance"]]);
});

test("Trek The Himalayas' calendar: seats, full batches, and ones kept for a group", () => {
  // Kedarkantha and Dayara as their pages showed them on 29 Dec 2026
  const c = calendar(`January-2027▾ Jan 4 – Jan 9 10 Seats Left • Filling Fast Jan 5 – Jan 10 7 Seats Left Jan 7 – Jan 12 Full Jan 13 – Jan 18 Open Jan 29 – Feb 3 Open
    March-2027▾ Mar 27 – Mar 31 Open Mar 27 – Mar 31 Open Family With Kids May-2027▾ May 1 – May 5 Open Senior Citizen Only May 2 – May 6 Open May 3 – May 7 On Request
    Filters Jan 13 – Jan 18 OpenFamily With Kids December-2027▾ Dec 1 – Dec 6 Open`);
  assert.deepEqual([...c.open], ["2027-01-04", "2027-01-05", "2027-01-13", "2027-01-29", "2027-03-27", "2027-05-02", "2027-12-01"]);
  assert.deepEqual(c.seats, { "2027-01-04": 10, "2027-01-05": 7 });
  assert.equal(c.listed.has("2027-01-07"), true);
  // The whole list printed twice changes nothing
  const twice = "January-2099 Jan 4 – Jan 9 3 Seats Left Jan 5 – Jan 10 Open ";
  assert.deepEqual(calendar(twice + twice), calendar(twice));
});

test("Trek The Himalayas: the calendar decides, and a big mismatch with the page's data is held", () => {
  const data = (days: number[]) => days.map((d) => `{"departureId":${d},"startDate":"2099-01-${String(d).padStart(2, "0")}T00:00:00","endDate":"x","mannualStatus":null,"autoStatus":null}`).join("");
  const shown = (days: number[]) => `<h3>January-2099<!-- -->▾</h3>${days.map((d) => `<div><p>Jan ${d} – Jan ${d + 5}</p><span>${d === 1 ? "4<!-- --> Seats Left" : "Open"}</span></div>`).join("")}`;
  const page = (a: number[], b: number[]) => parseTth(`<script>{"offers":{"@type":"Offer","priceCurrency":"INR","price":9500}</script><p>+5% GST</p>${shown(a)}<script>${data(b)}</script>`, "https://x.test");
  const good = page([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual([good.departures.length, good.seats, good.doubt], [6, { "2099-01-01": 4 }, undefined]);
  const bad = page([1, 2, 3, 4, 5, 6], [10, 11, 12, 13, 14, 15]);
  const r = run({ x: offer({ included: [] }) }, { x: { offer: bad } });
  assert.match(r.report.held[0], /not matching/);
  assert.equal(r.offers.x.feeBase, 9500);
});
