import { NextRequest, NextResponse } from "next/server";
import { cachedLive, canCheckLive, readLive } from "@/lib/operatorLive";
import { LIVE_SECONDS } from "@/lib/liveOperator";
import { getClientIp, rateLimit, rateLimitShared } from "@/lib/rateLimit";

// "Check latest price and seats" on a trek page. One reading is shared by everyone for 15 minutes
// (here and at the CDN), and the whole site makes at most 60 readings an hour, so however often
// the button is pressed the operator's site barely notices.

export const maxDuration = 30;

const answer = (body: object, seconds: number, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": seconds ? `public, max-age=0, s-maxage=${seconds}` : "no-store" } });

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  if (!canCheckLive(slug)) return answer({ status: "unavailable" }, 0, 404);
  const hit = cachedLive(slug);
  if (hit) return answer(hit, 60);
  if (!rateLimit(`operator-live:${getClientIp(req)}`, 10, 10 * 60_000).allowed) return answer({ status: "busy" }, 0, 429);
  if (!(await rateLimitShared("operator-live:all", 60, 3600_000)).allowed) return answer({ status: "busy" }, 0, 429);
  const result = await readLive(slug);
  return answer(result, result.status === "unavailable" ? 300 : LIVE_SECONDS);
}
