import { createHmac, timingSafeEqual } from "node:crypto";

// The link that confirms a new email address. Until it's used the account keeps its old address, so
// a typo can't lock anyone out and nobody can claim an address that isn't theirs. The token is
// signed, not stored: it names the account, the address it had and the one it asked for, so it stops
// working as soon as the account's address changes. It only works for someone signed in to that
// account (auth/change-email), so a stranger who receives a mistyped link can do nothing with it.

export const EMAIL_CHANGE_MINUTES = 60;

export type EmailChange = { userId: string; from: string; to: string };

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(`email-change:${body}`).digest();

export function makeEmailChangeToken({ userId, from, to }: EmailChange, secret: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ userId, from, to, exp: now + EMAIL_CHANGE_MINUTES * 60_000 })).toString("base64url");
  return `${body}.${sign(body, secret).toString("base64url")}`;
}

/** What a token asks for, or null when it's altered, expired or not one of ours */
export function readEmailChangeToken(token: string, secret: string, now = Date.now()): EmailChange | null {
  const [body, mac, extra] = token.split(".");
  if (!body || !mac || extra !== undefined || !secret) return null;
  const given = Buffer.from(mac, "base64url"), expected = sign(body, secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const { userId, from, to, exp } = JSON.parse(Buffer.from(body, "base64url").toString());
  return exp > now ? { userId, from, to } : null;
}
