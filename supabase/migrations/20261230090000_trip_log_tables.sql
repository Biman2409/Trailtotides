-- Trips, wishlists and what a member has been told they earned, as rows instead of files.
-- Files were served from a cache for up to an hour, so a second change could start from the old
-- list and lose the first, and the same XP and badges were announced again and again.
-- Only the server reads and writes these. Safe to run twice.

CREATE TABLE IF NOT EXISTS public.trip_log (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9-]{1,120}$'),
  -- The day they did it, which they can set; logged_at is when they told us (unknown for old ones)
  done_on date NOT NULL,
  logged_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, slug)
);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9-]{1,120}$'),
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, slug)
);

-- What each member has already been told about. NULL means never told anything.
CREATE TABLE IF NOT EXISTS public.earned_told (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  badges text[],
  xp jsonb
);

ALTER TABLE public.trip_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earned_told ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trip_log, public.wishlist_items, public.earned_told FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trip_log, public.wishlist_items, public.earned_told TO service_role;

-- Marks badges and XP as told and hands back what had been told before. The row is locked while it
-- does, so two tabs asking at the same moment can't both announce the same thing. Counts only go
-- up: taking a trip off the log and putting it back isn't news.
CREATE OR REPLACE FUNCTION public.claim_earned(p_user uuid, p_badges text[], p_xp jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $$
DECLARE was public.earned_told;
BEGIN
  INSERT INTO public.earned_told (user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
  SELECT * INTO was FROM public.earned_told WHERE user_id = p_user FOR UPDATE;
  UPDATE public.earned_told SET
    badges = ARRAY(SELECT DISTINCT b FROM unnest(COALESCE(was.badges, '{}') || p_badges) b ORDER BY b),
    xp = (SELECT COALESCE(jsonb_object_agg(k, GREATEST((was.xp ->> k)::int, (p_xp ->> k)::int)), '{}')
          FROM (SELECT jsonb_object_keys(COALESCE(was.xp, '{}')) UNION SELECT jsonb_object_keys(p_xp)) x(k))
  WHERE user_id = p_user;
  RETURN jsonb_build_object('badges', was.badges, 'xp', was.xp);
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_earned(uuid, text[], jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_earned(uuid, text[], jsonb) TO service_role;
