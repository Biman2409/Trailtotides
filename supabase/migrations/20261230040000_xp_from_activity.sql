-- XP for taking part, not only for going: Trail Mates, trips together, group trips, challenges and
-- bringing friends.
--
-- Most XP is worked out from what's on an account right now (reviews, photos, stories, comments),
-- so it can't be asked for by a browser and goes when the thing goes. What takes two people is
-- different: it's written down here when it happens and kept, so nobody loses points because
-- someone else left, and ending a friendship or blocking someone never costs anything.

CREATE TABLE IF NOT EXISTS public.xp_awards (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('mate', 'together', 'group_trip', 'challenge', 'invite')),
  -- What it was for, scrambled: enough to give it once, without keeping a list of who knew whom
  ref text NOT NULL CHECK (char_length(ref) = 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, action, ref)
);
-- A new member counts as brought by one person: whoever's link they used first
CREATE UNIQUE INDEX IF NOT EXISTS xp_awards_invite_idx ON public.xp_awards (ref) WHERE action = 'invite';
ALTER TABLE public.xp_awards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.xp_awards FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.xp_awards TO service_role;

-- ── Written down as it happens ───────────────────────────────────────────────
-- Both people, once per pair, however often they part and make up
CREATE OR REPLACE FUNCTION public.xp_for_mates() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status = 'accepted' THEN
    INSERT INTO public.xp_awards (user_id, action, ref) VALUES
      (NEW.requester_id, 'mate', pg_catalog.md5(NEW.addressee_id::text)),
      (NEW.addressee_id, 'mate', pg_catalog.md5(NEW.requester_id::text))
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS xp_for_mates ON public.trail_mates;
CREATE TRIGGER xp_for_mates AFTER INSERT OR UPDATE OF status ON public.trail_mates
  FOR EACH ROW EXECUTE FUNCTION public.xp_for_mates();

-- Once per adventure, so a group of eight stamping one trip isn't seven trips
CREATE OR REPLACE FUNCTION public.xp_for_together() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status = 'confirmed' THEN
    INSERT INTO public.xp_awards (user_id, action, ref) VALUES
      (NEW.asker_id, 'together', pg_catalog.md5(NEW.slug)), (NEW.other_id, 'together', pg_catalog.md5(NEW.slug))
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS xp_for_together ON public.done_together;
CREATE TRIGGER xp_for_together AFTER INSERT OR UPDATE OF status ON public.done_together
  FOR EACH ROW EXECUTE FUNCTION public.xp_for_together();

-- A group of two or more that has settled on a trip. Once per group, whoever joins first or last.
CREATE OR REPLACE FUNCTION public.xp_for_group_trip() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE g uuid;
BEGIN
  IF TG_TABLE_NAME = 'match_groups' THEN g := NEW.id; ELSE g := NEW.group_id; END IF;
  INSERT INTO public.xp_awards (user_id, action, ref)
  SELECT m.user_id, 'group_trip', pg_catalog.md5(g::text)
  FROM public.match_group_members m JOIN public.match_groups t ON t.id = m.group_id
  WHERE m.group_id = g AND t.trip_slug IS NOT NULL AND t.trip_start IS NOT NULL
    AND (SELECT count(*) FROM public.match_group_members n WHERE n.group_id = g) >= 2
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS xp_for_group_trip ON public.match_groups;
CREATE TRIGGER xp_for_group_trip AFTER UPDATE OF trip_slug, trip_start ON public.match_groups
  FOR EACH ROW EXECUTE FUNCTION public.xp_for_group_trip();
DROP TRIGGER IF EXISTS xp_for_group_trip ON public.match_group_members;
CREATE TRIGGER xp_for_group_trip AFTER INSERT ON public.match_group_members
  FOR EACH ROW EXECUTE FUNCTION public.xp_for_group_trip();

-- A challenge counts once a second person is in: starting one alone is only a wish
CREATE OR REPLACE FUNCTION public.xp_for_challenge() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.xp_awards (user_id, action, ref)
  SELECT c.user_id, 'challenge', pg_catalog.md5(NEW.challenge_id::text)
  FROM public.challenge_members c
  WHERE c.challenge_id = NEW.challenge_id AND c.status = 'in'
    AND (SELECT count(*) FROM public.challenge_members n WHERE n.challenge_id = NEW.challenge_id AND n.status = 'in') >= 2
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS xp_for_challenge ON public.challenge_members;
CREATE TRIGGER xp_for_challenge AFTER INSERT OR UPDATE OF status ON public.challenge_members
  FOR EACH ROW EXECUTE FUNCTION public.xp_for_challenge();

REVOKE EXECUTE ON FUNCTION public.xp_for_mates(), public.xp_for_together(), public.xp_for_group_trip(), public.xp_for_challenge() FROM PUBLIC, anon, authenticated;

-- ── Everything that earns, for one member, in one go ─────────────────────────
CREATE OR REPLACE FUNCTION public.member_activity(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT pg_catalog.jsonb_build_object(
    'reviews', COALESCE((SELECT pg_catalog.jsonb_agg(DISTINCT r.adventure_slug) FROM public.reviews r WHERE r.user_id = p_user), '[]'),
    'photos', COALESCE((SELECT pg_catalog.jsonb_object_agg(x.slug, x.n) FROM (SELECT p.slug, count(*) n FROM public.adventure_photos p WHERE p.user_id = p_user GROUP BY p.slug) x), '{}'),
    'stories', (SELECT count(*) FROM public.stories s WHERE s.submitted_by = p_user AND s.status = 'published'),
    'asks', (SELECT count(*) FROM public.ask_me a WHERE a.user_id = p_user),
    -- Other people's posts they've commented on, each once: a chat under one photo is one comment here
    'comments', (
      SELECT count(DISTINCT COALESCE(c.photo_id, c.review_id, c.moment_id))
      FROM public.community_comments c
      LEFT JOIN public.adventure_photos p ON p.id = c.photo_id
      LEFT JOIN public.reviews r ON r.id = c.review_id
      LEFT JOIN public.trail_moments m ON m.id = c.moment_id
      LEFT JOIN public.done_together d ON d.id = m.together_id
      WHERE c.user_id = p_user AND COALESCE(p.user_id, r.user_id, m.user_id) IS DISTINCT FROM p_user AND d.other_id IS DISTINCT FROM p_user),
    -- Hearts and kudos from other people
    'cheers', (
      (SELECT count(*) FROM public.community_likes l
        LEFT JOIN public.adventure_photos p ON p.id = l.photo_id LEFT JOIN public.reviews r ON r.id = l.review_id
        WHERE COALESCE(p.user_id, r.user_id) = p_user AND l.user_id <> p_user)
      + (SELECT count(*) FROM public.kudos k
        JOIN public.trail_moments m ON m.id = k.moment_id LEFT JOIN public.done_together d ON d.id = m.together_id
        WHERE (m.user_id = p_user OR d.other_id = p_user) AND k.user_id <> p_user)),
    'awards', COALESCE((SELECT pg_catalog.jsonb_object_agg(x.action, x.n) FROM (SELECT w.action, count(*) n FROM public.xp_awards w WHERE w.user_id = p_user GROUP BY w.action) x), '{}')
  )
$$;
REVOKE EXECUTE ON FUNCTION public.member_activity(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_activity(uuid) TO service_role;

-- ── What's already happened counts too ───────────────────────────────────────
INSERT INTO public.xp_awards (user_id, action, ref)
SELECT t.requester_id, 'mate', md5(t.addressee_id::text) FROM public.trail_mates t WHERE t.status = 'accepted'
UNION SELECT t.addressee_id, 'mate', md5(t.requester_id::text) FROM public.trail_mates t WHERE t.status = 'accepted'
UNION SELECT d.asker_id, 'together', md5(d.slug) FROM public.done_together d WHERE d.status = 'confirmed'
UNION SELECT d.other_id, 'together', md5(d.slug) FROM public.done_together d WHERE d.status = 'confirmed'
UNION SELECT m.user_id, 'group_trip', md5(m.group_id::text) FROM public.match_group_members m JOIN public.match_groups g ON g.id = m.group_id
  WHERE g.trip_slug IS NOT NULL AND g.trip_start IS NOT NULL AND (SELECT count(*) FROM public.match_group_members n WHERE n.group_id = g.id) >= 2
UNION SELECT c.user_id, 'challenge', md5(c.challenge_id::text) FROM public.challenge_members c
  WHERE c.status = 'in' AND (SELECT count(*) FROM public.challenge_members n WHERE n.challenge_id = c.challenge_id AND n.status = 'in') >= 2
ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';
