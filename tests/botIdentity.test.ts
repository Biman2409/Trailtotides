// The operator bot's signature: other people's servers check it, so the format has to be exact.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { keyDirectory, publicJwk, signRequest, signingKey, thumbprint } from "../src/lib/botIdentity.mjs";
import { crawlDelay, politeFetch } from "../scripts/operators/collect.mjs";

const newKey = () => generateKeyPairSync("ed25519").privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");

/** Rebuilds what was signed from the headers alone, as a receiving server does, and checks it */
function checks(h: Record<string, string>, parts: Record<string, string>, jwk: { kty: string; crv: string; x: string }) {
  const params = h["Signature-Input"].replace(/^sig1=/, "");
  const names = /^\(([^)]*)\)/.exec(params)![1].split(" ");
  const base = [...names.map((n) => `${n}: ${parts[n]}`), `"@signature-params": ${params}`].join("\n");
  return verify(null, Buffer.from(base), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(/^sig1=:(.*):$/.exec(h.Signature)![1], "base64"));
}

test("the key id matches the published example (RFC 8037, A.3)", () => {
  assert.equal(thumbprint({ kty: "OKP", crv: "Ed25519", x: "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo" }), "kPrK_qmxVWaYVA9wwBF6Iuo3vVzz7TxHCTwXBygrS4k");
});

test("a signed request checks out for the site it was sent to, and no other", () => {
  const key = signingKey(newKey())!, h = signRequest("https://operator.test/a-trek", key) as unknown as Record<string, string>, agent = h["Signature-Agent"];
  const jwk = publicJwk(key) as { kty: string; crv: string; x: string };
  assert.equal(agent, '"https://www.trailtotides.com"');
  assert.match(h["Signature-Input"], /tag="web-bot-auth"$/);
  assert.equal(checks(h, { '"@authority"': "operator.test", '"signature-agent"': agent }, jwk), true);
  assert.equal(checks(h, { '"@authority"': "other.test", '"signature-agent"': agent }, jwk), false);
});

test("the key list is signed and never holds the private half", () => {
  const { body, headers } = keyDirectory(signingKey(newKey())!), jwk = JSON.parse(body).keys[0];
  assert.deepEqual(Object.keys(jwk).sort(), ["crv", "kty", "x"]);
  assert.equal(checks(headers as unknown as Record<string, string>, { '"@authority";req': "www.trailtotides.com" }, jwk), true);
});

test("the bot signs when it has a key and still runs without one", async () => {
  const seen: Headers[] = [];
  const fetchImpl = (async (_: string, o: RequestInit) => { seen.push(new Headers(o.headers)); return new Response("ok"); }) as unknown as typeof fetch;
  const before = process.env.BOT_SIGNING_KEY;
  try {
    delete process.env.BOT_SIGNING_KEY; await politeFetch("https://operator.test/", { fetchImpl });
    process.env.BOT_SIGNING_KEY = newKey(); await politeFetch("https://operator.test/", { fetchImpl });
  } finally { if (before === undefined) delete process.env.BOT_SIGNING_KEY; else process.env.BOT_SIGNING_KEY = before; }
  assert.equal(seen[0].has("signature"), false);
  assert.equal(seen[1].has("signature"), true);
});

test("Crawl-delay is read in seconds, and absent means none", () => {
  assert.equal(crawlDelay("User-agent: *\nCrawl-delay: 10\n"), 10_000);
  assert.equal(crawlDelay("User-agent: *\nAllow: /"), 0);
});
