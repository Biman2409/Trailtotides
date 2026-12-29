/**
 * How our operator bot proves who it is: Web Bot Auth (HTTP Message Signatures, RFC 9421, Ed25519).
 * Every request carries a signature made with our private key, and anyone can check it against the
 * public key we publish at /.well-known/http-message-signatures-directory. Vercel and Cloudflare let
 * bots on their verified lists through; a signature on its own, before they list us, opens nothing.
 *
 * The private key is BOT_SIGNING_KEY (scripts/operators/new-bot-key.mjs makes one). It belongs in
 * the GitHub repository's secrets and Vercel's environment variables, never in the code. Without it
 * the bot still runs, unsigned.
 */
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign } from "node:crypto";

export const BOT_HOME = "https://www.trailtotides.com";
export const DIRECTORY_PATH = "/.well-known/http-message-signatures-directory";
const MINUTE = 60;

/** The private key from its environment variable (PKCS#8, base64), or undefined when there is none */
export function signingKey(value = process.env.BOT_SIGNING_KEY) {
  if (!value?.trim()) return undefined;
  const key = createPrivateKey({ key: Buffer.from(value.trim(), "base64"), format: "der", type: "pkcs8" });
  if (key.asymmetricKeyType !== "ed25519") throw new Error("BOT_SIGNING_KEY must be an Ed25519 key");
  return key;
}

/** The public half as a JWK, and its thumbprint (RFC 7638), which is the key's id */
export function publicJwk(key) {
  const { kty, crv, x } = createPublicKey(key).export({ format: "jwk" });
  return { kty, crv, x };
}
export const thumbprint = ({ crv, kty, x }) => createHash("sha256").update(JSON.stringify({ crv, kty, x })).digest("base64url");

function signed(key, label, lines, tag, { now, seconds }) {
  const created = Math.floor(now / 1000);
  const params = `(${lines.map(([name]) => name).join(" ")});created=${created};keyid="${thumbprint(publicJwk(key))}";alg="ed25519";expires=${created + seconds};nonce="${randomBytes(64).toString("base64")}";tag="${tag}"`;
  const base = [...lines.map(([name, value]) => `${name}: ${value}`), `"@signature-params": ${params}`].join("\n");
  return { "Signature-Input": `${label}=${params}`, Signature: `${label}=:${sign(null, Buffer.from(base), key).toString("base64")}:` };
}

/** Headers that sign one request. Good for a minute, and only for the site it is addressed to */
export function signRequest(url, key, now = Date.now()) {
  const agent = `"${BOT_HOME}"`;
  return {
    "Signature-Agent": agent,
    ...signed(key, "sig1", [['"@authority"', new URL(url).host.toLowerCase()], ['"signature-agent"', agent]], "web-bot-auth", { now, seconds: MINUTE }),
  };
}

/** The published key list, signed with the key it lists to show we hold it */
export function keyDirectory(key, now = Date.now()) {
  return {
    body: JSON.stringify({ keys: [publicJwk(key)] }),
    headers: {
      "Content-Type": "application/http-message-signatures-directory+json",
      "Cache-Control": "no-store",
      ...signed(key, "sig1", [['"@authority";req', new URL(BOT_HOME).host]], "http-message-signatures-directory", { now, seconds: 5 * MINUTE }),
    },
  };
}
