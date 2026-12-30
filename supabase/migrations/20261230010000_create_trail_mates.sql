-- Member profiles, Trail Mates, blocks and reports.
--
--   member_privacy   who can open someone's profile. No row means private, so everyone starts private.
--   trail_mates      one row per pair: a request, then a friendship once it's accepted
--   member_blocks    who has blocked whom
--   member_reports   what members flag for the team, with a copy of the words as they were
--   admin_log        what admins did, so any decision can be traced
--
-- Access rules (RLS): nothing here can be read or written from the browser. The site's own server
-- does it all (src/lib/people.ts), after checking who's signed in.

CREATE TABLE IF NOT EXISTS public.member_privacy (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'mates', 'public')),
  show_wishlist boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.trail_mates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- A declined request stays, so it can't simply be sent again; the sender only ever sees "sent"
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  -- The sender took a declined request back: it no longer shows on their side either
  withdrawn boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CHECK (requester_id <> addressee_id)
);
-- One row per pair, whichever of them asked: two people asking each other at once can't make two
CREATE UNIQUE INDEX IF NOT EXISTS trail_mates_pair_idx
  ON public.trail_mates (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
CREATE INDEX IF NOT EXISTS trail_mates_requester_idx ON public.trail_mates (requester_id);
CREATE INDEX IF NOT EXISTS trail_mates_addressee_idx ON public.trail_mates (addressee_id, status);

CREATE TABLE IF NOT EXISTS public.member_blocks (
  blocker_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS member_blocks_blocked_idx ON public.member_blocks (blocked_id);

-- A block and a friendship can't exist together, whichever is written last
CREATE OR REPLACE FUNCTION public.no_mates_when_blocked() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE a uuid; b uuid;
BEGIN
  IF TG_TABLE_NAME = 'member_blocks' THEN a := NEW.blocker_id; b := NEW.blocked_id;
  ELSE a := NEW.requester_id; b := NEW.addressee_id; END IF;
  -- One at a time per pair, so a block and an accept at the same moment can't pass each other
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(LEAST(a, b)::text || GREATEST(a, b)::text, 0));
  IF TG_TABLE_NAME = 'member_blocks' THEN
    DELETE FROM public.trail_mates t WHERE (t.requester_id = a AND t.addressee_id = b) OR (t.requester_id = b AND t.addressee_id = a);
  ELSIF EXISTS (SELECT 1 FROM public.member_blocks k WHERE (k.blocker_id = a AND k.blocked_id = b) OR (k.blocker_id = b AND k.blocked_id = a)) THEN
    RAISE EXCEPTION 'blocked';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.no_mates_when_blocked() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS no_mates_when_blocked ON public.member_blocks;
CREATE TRIGGER no_mates_when_blocked BEFORE INSERT ON public.member_blocks
  FOR EACH ROW EXECUTE FUNCTION public.no_mates_when_blocked();
DROP TRIGGER IF EXISTS no_mates_when_blocked ON public.trail_mates;
CREATE TRIGGER no_mates_when_blocked BEFORE INSERT OR UPDATE ON public.trail_mates
  FOR EACH ROW EXECUTE FUNCTION public.no_mates_when_blocked();

CREATE TABLE IF NOT EXISTS public.member_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The report outlives the account that sent it
  reporter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reported_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('profile', 'request', 'photo', 'review', 'comment')),
  -- The photo, review, comment or request; empty for a profile
  target_id uuid,
  -- What it said when it was reported, in case it's changed or removed since
  snapshot text NOT NULL DEFAULT '' CHECK (char_length(snapshot) <= 2000),
  reason text NOT NULL CHECK (reason IN ('harassment', 'spam', 'fake', 'inappropriate', 'safety', 'other')),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'actioned', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS member_reports_status_idx ON public.member_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS member_reports_reported_idx ON public.member_reports (reported_id);
CREATE INDEX IF NOT EXISTS member_reports_reporter_idx ON public.member_reports (reporter_id);
-- One open report per person per thing: pressing twice doesn't fill the queue
CREATE UNIQUE INDEX IF NOT EXISTS member_reports_once_idx ON public.member_reports
  (reporter_id, reported_id, kind, coalesce(target_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE status = 'open';

CREATE TABLE IF NOT EXISTS public.admin_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(action) <= 100),
  detail text NOT NULL DEFAULT '' CHECK (char_length(detail) <= 300),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_log_created_idx ON public.admin_log (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_log_admin_idx ON public.admin_log (admin_id);

ALTER TABLE public.member_privacy ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trail_mates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_privacy, public.trail_mates, public.member_blocks, public.member_reports, public.admin_log FROM anon, authenticated;
GRANT ALL ON public.member_privacy, public.trail_mates, public.member_blocks, public.member_reports, public.admin_log TO service_role;

-- Which of these people's names the viewer can click, with the username the link needs. Private
-- people, blocked pairs and accounts without a username are simply left out.
CREATE OR REPLACE FUNCTION public.people_links(p_viewer uuid, p_ids uuid[])
RETURNS TABLE (id uuid, username text)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT p.id, p.username
  FROM public.profiles p
  JOIN public.member_privacy m ON m.user_id = p.id AND m.visibility <> 'private'
  WHERE p.id = ANY (p_ids) AND p.username IS NOT NULL AND p.role <> 'operator'
    AND NOT EXISTS (
      SELECT 1 FROM public.member_blocks b
      WHERE (b.blocker_id = p.id AND b.blocked_id = p_viewer) OR (b.blocker_id = p_viewer AND b.blocked_id = p.id)
    )
$$;
REVOKE EXECUTE ON FUNCTION public.people_links(uuid, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.people_links(uuid, uuid[]) TO service_role;

-- Let the API see the new tables straight away
NOTIFY pgrst, 'reload schema';
