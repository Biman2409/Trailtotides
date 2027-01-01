// What a member's profile page shows beyond the passport: their posts, and what you have in common.
import type { SupabaseClient } from "@supabase/supabase-js";
import { adventures, type Adventure } from "@/lib/data";
import { getACE, type ACE } from "@/lib/ace";
import { currentAce } from "@/lib/aceUpgrade";
import { AXES, bucketFor, matchScore } from "@/lib/fitness";
import { photosBy, type PhotoRow } from "@/lib/photosServer";
import { tripsOf, wishesOf } from "@/lib/userLists";
import type { Person } from "@/lib/peopleServer";
import type { Section } from "@/lib/people";

const bySlug = new Map(adventures.map((a) => [a.slug, a]));
const demand = (a: Adventure) => Object.values(getACE(a)).reduce((n, x) => n + x, 0);
const real = (slugs: string[]) => slugs.flatMap((s) => bySlug.get(s) ?? []);

/** The eight capability scores, or null before the assessment. Only these: health answers aren't here. */
export function aceOf(meta: Record<string, unknown> | undefined): ACE | null {
  const raw = meta?.ace_profile as Partial<ACE> | undefined;
  if (!raw || !AXES.some((ax) => (raw[ax] ?? 0) > 0)) return null;
  return currentAce(Object.fromEntries(AXES.map((ax) => [ax, Number(raw[ax]) || 0])) as unknown as ACE, meta?.ace_profile_answers);
}

/** Each person's saved result as it is today. A group's seats only hold the levels from the day someone
 *  joined, so those are used just for anyone missing here: no saved result, or it couldn't be read. */
export async function acesOf(admin: SupabaseClient, ids: string[]): Promise<Map<string, ACE>> {
  const found = await Promise.all([...new Set(ids)].map(async (id) => {
    const ace = await admin.auth.admin.getUserById(id).then((r) => aceOf(r.data.user?.user_metadata), () => null);
    return ace && ([id, ace] as const);
  }));
  return new Map(found.filter((x) => x !== null));
}

/** Someone's wishlist and finished adventures. Callers decide what may be shown. */
export async function saved(admin: SupabaseClient, id: string) {
  const [wishes, trips] = await Promise.all([
    wishesOf(admin, id),
    tripsOf(admin, id),
  ]);
  return { wishes, done: trips.map((t) => t.slug) };
}

export interface PersonPosts {
  ace: ACE | null;
  photos: PhotoRow[];
  reviews: { id: string; rating: number; body: string; created_at: string; adventure: Adventure }[];
  stories: { slug: string; title: string; excerpt: string }[];
  /** null when they keep it to themselves */
  wishlist: Adventure[] | null;
  common: { done: Adventure[]; wished: Adventure[]; ready: Adventure[] } | null;
}

export async function personPosts(admin: SupabaseClient, person: Person, viewer: { id: string; meta: Record<string, unknown> }): Promise<PersonPosts> {
  const id = person.user.id, self = person.relation === "self";
  // Hidden sections are never read, so there's nothing to leak. The owner's preview goes through here too.
  const shows = (s: Section) => person.privacy.shown.includes(s), none = Promise.resolve({ data: [] as never[] });
  const [photos, reviews, stories, theirs, mine] = await Promise.all([
    shows("photos") ? photosBy(admin, id) : [],
    !shows("reviews") ? none : admin.from("reviews").select("id, adventure_slug, rating, body, created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(20),
    !shows("stories") ? none : admin.from("stories").select("slug, title, excerpt").eq("submitted_by", id).eq("status", "published").order("created_at", { ascending: false }).limit(10),
    saved(admin, id),
    self ? null : saved(admin, viewer.id),
  ]);
  const ace = shows("ace") ? aceOf(person.user.user_metadata) : null, myAce = aceOf(viewer.meta);
  const wishlist = shows("wishlist") ? real(theirs.wishes) : null;

  let common: PersonPosts["common"] = null;
  if (mine) {
    const both = (a: string[], b: string[]) => real(a.filter((s) => b.includes(s)));
    const ready = ace && myAce
      ? adventures.filter((a) => a.type === "Trekking" && !mine.done.includes(a.slug) && !theirs.done.includes(a.slug) && [ace, myAce].every((x) => bucketFor(matchScore(x, a)).key === "ready"))
          // The ones that ask most of you both first
          .sort((a, b) => demand(b) - demand(a)).slice(0, 3)
      : [];
    // Only from sections they show
    common = { done: shows("passport") ? both(mine.done, theirs.done) : [], wished: wishlist ? both(mine.wishes, theirs.wishes) : [], ready };
  }
  return {
    ace, photos: photos.slice(0, 24), wishlist, common,
    reviews: (reviews.data ?? []).flatMap((r) => { const adventure = bySlug.get(r.adventure_slug); return adventure ? [{ ...r, adventure }] : []; }),
    stories: stories.data ?? [],
  };
}
