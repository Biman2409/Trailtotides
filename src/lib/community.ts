// Likes and comments on traveller photos and reviews: what the server and the browser both need.
// Tables: supabase/migrations/20261230000000_create_photos_and_community.sql

/** Per person, per adventure. The database enforces the same number (limit_adventure_photos). */
export const MAX_PHOTOS_PER_ADVENTURE = 5;
export const MAX_COMMENT = 500;

/** "moment" is a trip at the Campfire */
export type CommunityKind = "photo" | "review" | "moment";
export interface CommunityCounts { likes: number; liked: boolean; comments: number }
export interface CommunityComment {
  id: string;
  username: string;
  body: string;
  created_at: string;
  /** Their username, when you may open their profile */
  handle: string | null;
  /** You wrote it, so you can delete it */
  mine: boolean;
}

/** The name shown next to what someone posts. Never any part of their email address. */
export function publicName(user: { user_metadata?: Record<string, unknown> }): string {
  const m = user.user_metadata ?? {};
  for (const n of [m.username, m.full_name]) if (typeof n === "string" && n.trim()) return n.trim().slice(0, 100);
  return "Explorer";
}

export function timeAgo(dateStr: string): string {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months}mo ago` : `${Math.floor(months / 12)}y ago`;
}
