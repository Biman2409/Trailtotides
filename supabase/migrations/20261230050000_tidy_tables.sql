-- Tidies the tables: quicker lookups, simpler access rules, and nothing open that doesn't need to
-- be. No member's data is changed or removed. Safe to run more than once.
--
-- Who can reach what, from here on:
--   visitors (anon)      no table at all; every public page is built on the server
--   signed-in members    only the nine tables listed under "Members", and only their own rows
--                        (or their own group's)
--   the server           everything, with the service role

-- ── Lookups ─────────────────────────────────────────────────────────────────
-- Columns that point at an account need an index, or deleting one reads the whole table
CREATE INDEX IF NOT EXISTS stories_author_idx ON public.stories (submitted_by, created_at DESC);
CREATE INDEX IF NOT EXISTS match_groups_owner_idx ON public.match_groups (owner_id);
CREATE INDEX IF NOT EXISTS match_group_picks_added_idx ON public.match_group_picks (added_by);
CREATE INDEX IF NOT EXISTS match_group_votes_user_idx ON public.match_group_votes (user_id);
CREATE INDEX IF NOT EXISTS operator_ratings_user_idx ON public.operator_ratings (user_id);
CREATE INDEX IF NOT EXISTS outbound_clicks_user_idx ON public.outbound_clicks (user_id) WHERE user_id IS NOT NULL;

-- The key (group_id, slug, user_id) already answers this one
DROP INDEX IF EXISTS public.match_group_votes_group_idx;
-- The admin page reads both tables by date alone; these only slowed down every write
DROP INDEX IF EXISTS public.outbound_clicks_operator_idx;
DROP INDEX IF EXISTS public.site_events_event_idx;

-- Hearts and comments per post. The old version compared through a CASE, which can't use an index,
-- so it read every like and comment on the site for each photo shown.
CREATE OR REPLACE FUNCTION public.community_counts(p_photos boolean, p_ids uuid[], p_viewer uuid)
RETURNS TABLE (id uuid, likes bigint, comments bigint, liked boolean)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT t.id,
    (SELECT count(*) FROM public.community_likes l WHERE l.photo_id = t.id),
    (SELECT count(*) FROM public.community_comments c WHERE c.photo_id = t.id),
    EXISTS (SELECT 1 FROM public.community_likes l WHERE l.photo_id = t.id AND l.user_id = p_viewer)
  FROM unnest(p_ids) AS t(id) WHERE p_photos
  UNION ALL
  SELECT t.id,
    (SELECT count(*) FROM public.community_likes l WHERE l.review_id = t.id),
    (SELECT count(*) FROM public.community_comments c WHERE c.review_id = t.id),
    EXISTS (SELECT 1 FROM public.community_likes l WHERE l.review_id = t.id AND l.user_id = p_viewer)
  FROM unnest(p_ids) AS t(id) WHERE NOT p_photos
$$;

-- ── Columns ─────────────────────────────────────────────────────────────────
-- Every row has these already; now every row must
ALTER TABLE public.profiles ALTER COLUMN created_at SET NOT NULL, ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE public.stories ALTER COLUMN created_at SET NOT NULL, ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE public.contact_messages ALTER COLUMN created_at SET NOT NULL;
ALTER TABLE public.operator_ratings ALTER COLUMN created_at SET NOT NULL;

-- Never used: a member's picture is kept with their login. Only goes if it's empty.
DO $$
DECLARE used boolean;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'avatar_url') THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.profiles WHERE avatar_url IS NOT NULL)' INTO used;
    IF NOT used THEN ALTER TABLE public.profiles DROP COLUMN avatar_url; END IF;
  END IF;
END $$;

-- A profile belongs to an account and goes with it, like everything else a member has here
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_id_fkey' AND conrelid = 'public.profiles'::regclass) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- ── Rules nobody uses ───────────────────────────────────────────────────────
-- The site reads and writes these on the server. Left open, anyone could post contact messages or
-- ratings straight to the database, past the spam checks, or read which account wrote what.
DROP POLICY IF EXISTS "Anyone can insert contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Users insert own rating" ON public.operator_ratings;
DROP POLICY IF EXISTS "Users view own rating" ON public.operator_ratings;
DROP POLICY IF EXISTS "Anyone can read published stories" ON public.stories;
DROP POLICY IF EXISTS "Anyone can read reviews" ON public.reviews;
-- The service role passes every rule anyway
DROP POLICY IF EXISTS "Service role read all" ON public.contact_messages;
DROP POLICY IF EXISTS "Service role full access" ON public.operator_ratings;
DROP POLICY IF EXISTS "Service role full access" ON public.stories;
-- The admin page uses the service role too, so this only let visitors ask whether an account is an admin
DROP POLICY IF EXISTS "Admin read all" ON public.profiles;
DROP FUNCTION IF EXISTS public.is_admin(uuid);

-- ── Members ─────────────────────────────────────────────────────────────────
-- The same rules as before for the tables a member's own session reads and writes. (SELECT
-- auth.uid()) is worked out once per query, not once per row.
DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Owner updates group" ON public.match_groups;
CREATE POLICY "Owner updates group" ON public.match_groups FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Owner deletes group" ON public.match_groups;
CREATE POLICY "Owner deletes group" ON public.match_groups FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Members update own seat" ON public.match_group_members;
CREATE POLICY "Members update own seat" ON public.match_group_members FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Leave or owner removes" ON public.match_group_members;
CREATE POLICY "Leave or owner removes" ON public.match_group_members FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_match_group_owner(group_id));

DROP POLICY IF EXISTS "Members add picks" ON public.match_group_picks;
CREATE POLICY "Members add picks" ON public.match_group_picks FOR INSERT TO authenticated
  WITH CHECK (added_by = (SELECT auth.uid()) AND public.is_match_group_member(group_id));
DROP POLICY IF EXISTS "Adder or owner removes picks" ON public.match_group_picks;
CREATE POLICY "Adder or owner removes picks" ON public.match_group_picks FOR DELETE TO authenticated
  USING (added_by = (SELECT auth.uid()) OR public.is_match_group_owner(group_id));

DROP POLICY IF EXISTS "Members cast own vote" ON public.match_group_votes;
CREATE POLICY "Members cast own vote" ON public.match_group_votes FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND public.is_match_group_member(group_id));
DROP POLICY IF EXISTS "Members change own vote" ON public.match_group_votes;
CREATE POLICY "Members change own vote" ON public.match_group_votes FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()) AND public.is_match_group_member(group_id));
DROP POLICY IF EXISTS "Members clear own vote" ON public.match_group_votes;
CREATE POLICY "Members clear own vote" ON public.match_group_votes FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users read own comparisons" ON public.saved_comparisons;
CREATE POLICY "Users read own comparisons" ON public.saved_comparisons FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users add own comparisons" ON public.saved_comparisons;
CREATE POLICY "Users add own comparisons" ON public.saved_comparisons FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users delete own comparisons" ON public.saved_comparisons;
CREATE POLICY "Users delete own comparisons" ON public.saved_comparisons FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users read own searches" ON public.saved_searches;
CREATE POLICY "Users read own searches" ON public.saved_searches FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users add own searches" ON public.saved_searches;
CREATE POLICY "Users add own searches" ON public.saved_searches FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users update own searches" ON public.saved_searches;
CREATE POLICY "Users update own searches" ON public.saved_searches FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users delete own searches" ON public.saved_searches;
CREATE POLICY "Users delete own searches" ON public.saved_searches FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users read own quote requests" ON public.quote_requests;
CREATE POLICY "Users read own quote requests" ON public.quote_requests FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users add own quote requests" ON public.quote_requests;
CREATE POLICY "Users add own quote requests" ON public.quote_requests FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

-- What a member's session may do at all, before those rules are even asked
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (full_name, phone, username, updated_at) ON public.profiles TO authenticated;
GRANT SELECT, DELETE, UPDATE (name, invite_code) ON public.match_groups TO authenticated;
GRANT SELECT, DELETE, UPDATE (display_name, ace, updated_at) ON public.match_group_members TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.match_group_picks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_group_votes TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_comparisons TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_searches TO authenticated;
GRANT SELECT, INSERT ON public.quote_requests TO authenticated;
-- Trip alerts are off and the table isn't on the live site yet (20261228000000_create_trip_watches.sql)
DO $$ BEGIN
  IF to_regclass('public.trip_watches') IS NOT NULL THEN
    GRANT SELECT, INSERT, DELETE ON public.trip_watches TO authenticated;
  END IF;
END $$;

-- A new table starts closed: a migration has to open it on purpose
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;

-- ── Functions ───────────────────────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public.guard_profile_privileged_columns() FROM PUBLIC, anon, authenticated;
-- Members use this to reset an invite link; visitors have no use for it
REVOKE EXECUTE ON FUNCTION public.new_match_group_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.new_match_group_code() TO authenticated, service_role;
ALTER FUNCTION public.rate_limit_hit(text, integer, integer) SET search_path = '';

-- ── What each table is for ──────────────────────────────────────────────────
-- Shown in the Supabase dashboard
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('profiles', 'Accounts: one row per account: name, username, role and member number'),
    ('member_privacy', 'Accounts: who can see a member''s profile, and which parts of it'),
    ('ace_medical', 'Accounts: private health answers from the ACE quiz. Never shown to anyone else'),
    ('stories', 'Content: stories members sent in, waiting or published'),
    ('reviews', 'Content: adventure reviews, one per member per adventure'),
    ('operator_ratings', 'Content: members'' star ratings of operators'),
    ('adventure_photos', 'Content: members'' photos on adventure pages. The files are in the adventure-photos bucket'),
    ('community_likes', 'Content: hearts on photos and reviews'),
    ('community_comments', 'Content: comments on photos, reviews and Campfire posts'),
    ('saved_comparisons', 'Planning: comparisons a member saved, and their share links'),
    ('saved_searches', 'Planning: searches a member saved'),
    ('quote_requests', 'Planning: price requests sent to operators'),
    ('wishlist_alert_state', 'Planning: what the daily alert last told a member about their wishlist'),
    ('trip_watches', 'Planning: treks and dates a member asked to be told about'),
    ('match_groups', 'Groups: each group, its invite link and the trip it settled on'),
    ('match_group_members', 'Groups: who is in a group, with their ACE levels'),
    ('match_group_picks', 'Groups: adventures on a group''s wishlist'),
    ('match_group_votes', 'Groups: votes on those adventures'),
    ('group_dates', 'Groups: dates suggested for the trip'),
    ('group_date_votes', 'Groups: who can make which date'),
    ('group_messages', 'Groups: the group chat'),
    ('group_seen', 'Groups: how far each member has read the chat'),
    ('group_packing', 'Groups: the shared packing list'),
    ('trail_mates', 'Trail Mates: requests and friendships'),
    ('mate_links', 'Trail Mates: each member''s own invite link'),
    ('mate_messages', 'Trail Mates: chats between two mates'),
    ('done_together', 'Trail Mates: trips two mates say they did together'),
    ('trail_moments', 'Trail Mates: Campfire posts'),
    ('kudos', 'Trail Mates: cheers on Campfire posts'),
    ('ask_me', 'Trail Mates: adventures a member is happy to be asked about'),
    ('company_posts', 'Trail Mates: members looking for company on an adventure'),
    ('mate_challenges', 'Trail Mates: challenges between mates'),
    ('challenge_members', 'Trail Mates: who is in each challenge'),
    ('notifications', 'Trail Mates: news for a member'),
    ('member_blocks', 'Safety: who has blocked whom'),
    ('member_reports', 'Safety: reports for the admins to look at'),
    ('xp_awards', 'XP: earned with other people, kept once given'),
    ('admin_log', 'Admin: what admins changed, and when'),
    ('contact_messages', 'Admin: messages from the contact page'),
    ('site_events', 'Numbers: page events, without who did them'),
    ('outbound_clicks', 'Numbers: clicks through to operators'),
    ('rate_limits', 'Numbers: short-lived counters that stop floods of requests')
  ) AS v(t, about) LOOP
    IF to_regclass('public.' || r.t) IS NOT NULL THEN EXECUTE format('COMMENT ON TABLE public.%I IS %L', r.t, r.about); END IF;
  END LOOP;
END $$;

-- Fresh figures for the query planner
ANALYZE;
NOTIFY pgrst, 'reload schema';
