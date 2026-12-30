-- Trail Mates, next round: personal invite links, group trips (dates, chat, packing), comments at
-- the Campfire, mate challenges, and the setting for emails about all of it.
--
--   mate_links         the code in someone's personal invite link
--   group_dates        days a group could start on; group_date_votes: who can make each
--   group_messages     the group's chat; group_seen: how far each member has read
--   group_packing      the shared packing list
--   mate_challenges    "three adventures by March"; challenge_members: who's in
--
-- Like the rest of Trail Mates these are read and written only by the server, which checks who's
-- asking. What must hold whatever the server does is enforced here.

-- ── Existing tables ──────────────────────────────────────────────────────────
ALTER TABLE public.member_privacy ADD COLUMN IF NOT EXISTS mate_emails boolean NOT NULL DEFAULT true;
ALTER TABLE public.mate_messages ADD COLUMN IF NOT EXISTS declined boolean NOT NULL DEFAULT false;

-- The trip a group has settled on. Members can't write these from a browser: browser updates are
-- limited to (name, invite_code) since 20261016000000.
ALTER TABLE public.match_groups ADD COLUMN IF NOT EXISTS trip_slug text CHECK (char_length(trip_slug) <= 120);
ALTER TABLE public.match_groups ADD COLUMN IF NOT EXISTS trip_start date;

ALTER TABLE public.community_comments ADD COLUMN IF NOT EXISTS moment_id uuid REFERENCES public.trail_moments(id) ON DELETE CASCADE;
ALTER TABLE public.community_comments DROP CONSTRAINT IF EXISTS community_comments_check;
ALTER TABLE public.community_comments ADD CONSTRAINT community_comments_check CHECK (num_nonnulls(photo_id, review_id, moment_id) = 1);
CREATE INDEX IF NOT EXISTS community_comments_moment_idx ON public.community_comments (moment_id, created_at);

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'accepted', 'photo_like', 'review_like', 'photo_comment', 'review_comment', 'kudos', 'together_ask', 'together_yes',
  'moment_comment', 'group_join', 'group_pick', 'group_trip', 'challenge_ask', 'challenge_join'));

ALTER TABLE public.member_reports DROP CONSTRAINT IF EXISTS member_reports_kind_check;
ALTER TABLE public.member_reports ADD CONSTRAINT member_reports_kind_check
  CHECK (kind IN ('profile', 'request', 'photo', 'review', 'comment', 'message', 'company', 'group_message'));

-- ── Invite links ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.mate_links (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE CHECK (code ~ '^[0-9a-f]{12}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ── Group trips ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.group_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.match_groups(id) ON DELETE CASCADE,
  day date NOT NULL,
  -- What someone added stays for the group when they delete their account
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, day)
);
CREATE INDEX IF NOT EXISTS group_dates_added_idx ON public.group_dates (added_by);
CREATE TABLE IF NOT EXISTS public.group_date_votes (
  date_id uuid NOT NULL REFERENCES public.group_dates(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  PRIMARY KEY (date_id, user_id)
);
CREATE INDEX IF NOT EXISTS group_date_votes_user_idx ON public.group_date_votes (user_id);

CREATE TABLE IF NOT EXISTS public.group_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.match_groups(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) > 0 AND char_length(body) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_messages_group_idx ON public.group_messages (group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS group_messages_sender_idx ON public.group_messages (sender_id);
CREATE TABLE IF NOT EXISTS public.group_seen (
  group_id uuid NOT NULL REFERENCES public.match_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX IF NOT EXISTS group_seen_user_idx ON public.group_seen (user_id);

CREATE TABLE IF NOT EXISTS public.group_packing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.match_groups(id) ON DELETE CASCADE,
  item text NOT NULL CHECK (char_length(btrim(item)) BETWEEN 1 AND 60),
  -- Who's bringing it
  taker_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  done boolean NOT NULL DEFAULT false,
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_packing_group_idx ON public.group_packing (group_id, created_at);
CREATE INDEX IF NOT EXISTS group_packing_taker_idx ON public.group_packing (taker_id);
CREATE INDEX IF NOT EXISTS group_packing_added_idx ON public.group_packing (added_by);

-- Two people, one of whom has blocked the other, can't be put in the same group. The lock is the
-- one a block takes (no_mates_when_blocked), so the two can't pass each other.
CREATE OR REPLACE FUNCTION public.no_group_when_blocked() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE other uuid;
BEGIN
  FOR other IN SELECT m.user_id FROM public.match_group_members m WHERE m.group_id = NEW.group_id AND m.user_id <> NEW.user_id ORDER BY m.user_id LOOP
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(LEAST(NEW.user_id, other)::text || GREATEST(NEW.user_id, other)::text, 0));
    IF EXISTS (SELECT 1 FROM public.member_blocks k WHERE (k.blocker_id = NEW.user_id AND k.blocked_id = other) OR (k.blocker_id = other AND k.blocked_id = NEW.user_id)) THEN
      RAISE EXCEPTION 'group closed to you';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.no_group_when_blocked() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS no_group_when_blocked ON public.match_group_members;
CREATE TRIGGER no_group_when_blocked BEFORE INSERT ON public.match_group_members
  FOR EACH ROW EXECUTE FUNCTION public.no_group_when_blocked();

-- ── Challenges ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.mate_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal smallint NOT NULL CHECK (goal BETWEEN 1 AND 20),
  starts date NOT NULL DEFAULT current_date,
  ends date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends > starts)
);
CREATE INDEX IF NOT EXISTS mate_challenges_owner_idx ON public.mate_challenges (owner_id);
CREATE TABLE IF NOT EXISTS public.challenge_members (
  challenge_id uuid NOT NULL REFERENCES public.mate_challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'asked' CHECK (status IN ('asked', 'in', 'out')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge_id, user_id)
);
CREATE INDEX IF NOT EXISTS challenge_members_user_idx ON public.challenge_members (user_id);

-- ── Reading ──────────────────────────────────────────────────────────────────
-- Messages in each of someone's groups that they haven't seen
CREATE OR REPLACE FUNCTION public.group_unread(p_me uuid)
RETURNS TABLE (group_id uuid, unread int)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT m.group_id, count(*)::int
  FROM public.match_group_members me
  JOIN public.group_messages m ON m.group_id = me.group_id AND m.sender_id <> p_me
  LEFT JOIN public.group_seen s ON s.group_id = me.group_id AND s.user_id = p_me
  WHERE me.user_id = p_me AND m.created_at > coalesce(s.seen_at, me.joined_at)
  GROUP BY m.group_id
$$;

-- Members whose profile is open enough to be asked, by part of a name or username
CREATE OR REPLACE FUNCTION public.find_people(p_me uuid, p_text text)
RETURNS TABLE (id uuid)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT p.id
  FROM public.profiles p
  JOIN public.member_privacy m ON m.user_id = p.id AND m.visibility <> 'private'
  WHERE p.id <> p_me AND p.username IS NOT NULL AND p.role <> 'operator'
    AND (strpos(lower(p.username), lower(p_text)) > 0 OR strpos(lower(coalesce(p.full_name, '')), lower(p_text)) > 0)
    AND NOT EXISTS (
      SELECT 1 FROM public.member_blocks b
      WHERE (b.blocker_id = p.id AND b.blocked_id = p_me) OR (b.blocker_id = p_me AND b.blocked_id = p.id)
    )
  ORDER BY lower(p.username) = lower(p_text) DESC, strpos(lower(p.username), lower(p_text)) = 1 DESC, p.username
  LIMIT 12
$$;
REVOKE EXECUTE ON FUNCTION public.group_unread(uuid), public.find_people(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.group_unread(uuid), public.find_people(uuid, text) TO service_role;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['mate_links', 'group_dates', 'group_date_votes', 'group_messages', 'group_seen', 'group_packing', 'mate_challenges', 'challenge_members'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
