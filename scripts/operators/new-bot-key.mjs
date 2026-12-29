/**
 * Usage: node scripts/operators/new-bot-key.mjs
 * Prints a new private key for the operator bot. Save the same line as BOT_SIGNING_KEY in the
 * GitHub repository's Actions secrets and in Vercel's environment variables, and nowhere else.
 */
import { generateKeyPairSync } from "node:crypto";
console.log(generateKeyPairSync("ed25519").privateKey.export({ format: "der", type: "pkcs8" }).toString("base64"));
