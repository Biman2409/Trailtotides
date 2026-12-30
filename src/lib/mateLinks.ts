// Whose invite link a code is, as far as the person opening it should know
import type { SupabaseClient } from "@supabase/supabase-js";
import { facesOf } from "@/lib/matesServer";
import type { Face } from "@/lib/mates";
import { blockedBetween, privacyOf } from "@/lib/peopleServer";

/** null when the link is dead: replaced, or its owner has gone, been banned, gone private or is blocked */
export async function linkOwner(admin: SupabaseClient, code: string, viewer?: string): Promise<{ id: string; face: Face } | null> {
  if (!/^[0-9a-f]{12}$/.test(code)) return null;
  const { data, error } = await admin.from("mate_links").select("user_id").eq("code", code).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const id = data.user_id as string;
  const [face, privacy, blocked] = await Promise.all([facesOf(admin, [id]).then((m) => m.get(id)), privacyOf(admin, id), viewer && viewer !== id ? blockedBetween(admin, viewer, id) : false]);
  return face && !blocked && (id === viewer || privacy.visibility !== "private") ? { id, face } : null;
}
