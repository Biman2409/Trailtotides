-- Traveller photos, and likes and comments on photos and reviews.
--
--   adventure_photos     one row per photo; the image itself is in the "adventure-photos" bucket.
--                        (The list used to be an _index.json file in that bucket, which only takes
--                        images, so it was refused and photos never showed.)
--   community_likes      one like per person per photo or review
--   community_comments   comments on a photo or a review
--
-- Access rules (RLS): nothing here can be read or written from the browser, because every row carries
-- an account id. The site's own server does it all (src/app/api/photos, src/app/api/community),
-- after checking who's signed in, and leaves the ids out of what it sends.

CREATE TABLE IF NOT EXISTS public.adventure_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL CHECK (char_length(slug) BETWEEN 1 AND 100),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL CHECK (char_length(username) BETWEEN 1 AND 100),
  avatar_id integer,
  caption text NOT NULL DEFAULT '' CHECK (char_length(caption) <= 120),
  url text NOT NULL,
  path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS adventure_photos_slug_idx ON public.adventure_photos (slug, created_at DESC);
CREATE INDEX IF NOT EXISTS adventure_photos_user_idx ON public.adventure_photos (user_id, slug);

-- At most 5 photos per person per adventure. Checked here as well as in the API, one insert at a
-- time per person and adventure, so several uploads at once can't slip past. The 5 is
-- MAX_PHOTOS_PER_ADVENTURE in src/lib/community.ts.
CREATE OR REPLACE FUNCTION public.limit_adventure_photos() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.user_id::text || NEW.slug, 0));
  IF (SELECT count(*) FROM public.adventure_photos p WHERE p.user_id = NEW.user_id AND p.slug = NEW.slug) >= 5 THEN
    RAISE EXCEPTION 'photo_limit';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.limit_adventure_photos() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS limit_adventure_photos ON public.adventure_photos;
CREATE TRIGGER limit_adventure_photos BEFORE INSERT ON public.adventure_photos
  FOR EACH ROW EXECUTE FUNCTION public.limit_adventure_photos();

-- Each like or comment is on exactly one thing, and goes when that thing or its author does
CREATE TABLE IF NOT EXISTS public.community_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id uuid REFERENCES public.adventure_photos(id) ON DELETE CASCADE,
  review_id uuid REFERENCES public.reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(photo_id, review_id) = 1),
  UNIQUE (photo_id, user_id),
  UNIQUE (review_id, user_id)
);
CREATE INDEX IF NOT EXISTS community_likes_user_idx ON public.community_likes (user_id);

CREATE TABLE IF NOT EXISTS public.community_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id uuid REFERENCES public.adventure_photos(id) ON DELETE CASCADE,
  review_id uuid REFERENCES public.reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL CHECK (char_length(username) BETWEEN 1 AND 100),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(photo_id, review_id) = 1)
);
CREATE INDEX IF NOT EXISTS community_comments_photo_idx ON public.community_comments (photo_id, created_at);
CREATE INDEX IF NOT EXISTS community_comments_review_idx ON public.community_comments (review_id, created_at);
CREATE INDEX IF NOT EXISTS community_comments_user_idx ON public.community_comments (user_id);

ALTER TABLE public.adventure_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.adventure_photos, public.community_likes, public.community_comments FROM anon, authenticated;
GRANT ALL ON public.adventure_photos, public.community_likes, public.community_comments TO service_role;

-- Like and comment totals for a page of photos or reviews, and which ones the viewer liked
CREATE OR REPLACE FUNCTION public.community_counts(p_photos boolean, p_ids uuid[], p_viewer uuid)
RETURNS TABLE (id uuid, likes bigint, comments bigint, liked boolean)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT t.id,
    (SELECT count(*) FROM public.community_likes l WHERE CASE WHEN p_photos THEN l.photo_id ELSE l.review_id END = t.id),
    (SELECT count(*) FROM public.community_comments c WHERE CASE WHEN p_photos THEN c.photo_id ELSE c.review_id END = t.id),
    EXISTS (SELECT 1 FROM public.community_likes l WHERE CASE WHEN p_photos THEN l.photo_id ELSE l.review_id END = t.id AND l.user_id = p_viewer)
  FROM unnest(p_ids) AS t(id)
$$;
REVOKE EXECUTE ON FUNCTION public.community_counts(boolean, uuid[], uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_counts(boolean, uuid[], uuid) TO service_role;

-- Let the API see the new tables straight away
NOTIFY pgrst, 'reload schema';
