-- Stories can be liked like photos and reviews are, story authors hear about likes and comments,
-- and news can go out by email (src/lib/newsServer.ts). Safe to run twice.

-- ── Likes on stories ─────────────────────────────────────────────────────────
ALTER TABLE public.community_likes ADD COLUMN IF NOT EXISTS story_id uuid REFERENCES public.stories(id) ON DELETE CASCADE;
ALTER TABLE public.community_likes DROP CONSTRAINT IF EXISTS community_likes_check;
ALTER TABLE public.community_likes ADD CONSTRAINT community_likes_check CHECK (num_nonnulls(photo_id, review_id, story_id) = 1);
-- One like per person per story
CREATE UNIQUE INDEX IF NOT EXISTS community_likes_story_id_user_id_key ON public.community_likes (story_id, user_id);
COMMENT ON TABLE public.community_likes IS 'Content: hearts on photos, reviews and stories';

-- ── News about stories, and what has been emailed ────────────────────────────
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'accepted', 'photo_like', 'review_like', 'photo_comment', 'review_comment', 'kudos', 'together_ask', 'together_yes',
  'moment_comment', 'group_join', 'group_pick', 'group_trip', 'challenge_ask', 'challenge_join', 'story_like', 'story_comment'));

-- Everything from before this counts as told already, so nobody gets a pile of old news
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notifications' AND column_name = 'emailed_at') THEN
    ALTER TABLE public.notifications ADD COLUMN emailed_at timestamptz;
    UPDATE public.notifications SET emailed_at = now();
  END IF;
END $$;
COMMENT ON COLUMN public.notifications.emailed_at IS 'When it went out by email, so the same news never goes twice';
CREATE INDEX IF NOT EXISTS notifications_to_email_idx ON public.notifications (user_id) WHERE read_at IS NULL AND emailed_at IS NULL;

-- ── Hearts on your stories count towards XP and badges, like the others ──────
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
        LEFT JOIN public.stories s ON s.id = l.story_id
        WHERE COALESCE(p.user_id, r.user_id, s.submitted_by) = p_user AND l.user_id <> p_user)
      + (SELECT count(*) FROM public.kudos k
        JOIN public.trail_moments m ON m.id = k.moment_id LEFT JOIN public.done_together d ON d.id = m.together_id
        WHERE (m.user_id = p_user OR d.other_id = p_user) AND k.user_id <> p_user)),
    'awards', COALESCE((SELECT pg_catalog.jsonb_object_agg(x.action, x.n) FROM (SELECT w.action, count(*) n FROM public.xp_awards w WHERE w.user_id = p_user GROUP BY w.action) x), '{}')
  )
$$;
REVOKE EXECUTE ON FUNCTION public.member_activity(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_activity(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
