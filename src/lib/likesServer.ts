// Saving a like, from a member or from someone without an account
import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getClientIp, rateLimitShared } from "./rateLimit";

export const TOO_MANY_LIKES = "That's a lot of love. Give the heart a rest and try again in a few minutes.";
/** Clearing the browser makes a new visitor, so one connection can only add so many likes to one
 *  post in a day. High enough for a hostel's shared wifi. */
const PER_CONNECTION = 10;

export async function likesAllowed(req: NextRequest, userId: string | undefined): Promise<boolean> {
  return (await rateLimitShared(`community-like:${userId ?? getClientIp(req)}`, 120, 10 * 60_000)).allowed;
}

/** Puts a like on or takes it off. "new" only when it wasn't there before. */
export async function saveLike(admin: SupabaseClient, req: NextRequest, like: {
  column: "photo_id" | "review_id" | "story_id"; id: string; on: boolean; userId?: string; visitorId?: string;
}): Promise<"new" | "done" | "too many" | "failed"> {
  const { column, id, on, userId, visitorId } = like;
  const who = userId ? { user_id: userId } : { visitor_id: visitorId! };
  const [whoColumn, whoId] = Object.entries(who)[0];
  const likes = () => admin.from("community_likes");

  if (on && !userId && !(await rateLimitShared(`visitor-like:${getClientIp(req)}:${id}`, PER_CONNECTION, 24 * 3600_000)).allowed) return "too many";
  const { error } = on ? await likes().insert({ [column]: id, ...who }) : await likes().delete().eq(column, id).eq(whoColumn, whoId);
  // 23505: already liked (a double tap, or another tab), which is what they asked for
  if (error && error.code !== "23505") { console.error("saving a like:", error); return "failed"; }
  // Liked before logging in, and again after: that's one person, so one like
  if (userId && visitorId) await likes().delete().eq(column, id).eq("visitor_id", visitorId);
  return on && !error ? "new" : "done";
}
