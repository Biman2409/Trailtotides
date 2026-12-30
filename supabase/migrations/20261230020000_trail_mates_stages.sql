-- Trail Mates, stages 2 to 4: chat, notifications, the Campfire, trips done together,
-- "ask me about it" and "looking for company".
--
--   mate_messages   chat between two mates. Only accepted mates can send (checked here, not just in the app)
--   notifications   what happened while you were away
--   trail_moments   adventures people finished, alone or together, for the Campfire
--   kudos           a pat on the back for a moment
--   done_together   two mates agreeing they did an adventure together
--   ask_me          members happy to answer questions about an adventure they've done
--   company_posts   members looking for people to go with
--
-- Access rules (RLS): nothing here can be read or written from the browser. The site's own server
-- does it all (src/lib/matesServer.ts), after checking who's signed in and what they may see.

CREATE TABLE IF NOT EXISTS public.mate_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'adventure', 'group')),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 1000),
  -- The adventure's slug, or the group's invite code
  ref text CHECK (char_length(ref) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CHECK (sender_id <> recipient_id),
  CHECK (CASE WHEN kind = 'text' THEN char_length(btrim(body)) > 0 AND ref IS NULL ELSE ref IS NOT NULL END)
);
CREATE INDEX IF NOT EXISTS mate_messages_pair_idx
  ON public.mate_messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at DESC);
CREATE INDEX IF NOT EXISTS mate_messages_sender_idx ON public.mate_messages (sender_id);
CREATE INDEX IF NOT EXISTS mate_messages_recipient_idx ON public.mate_messages (recipient_id);
CREATE INDEX IF NOT EXISTS mate_messages_unread_idx ON public.mate_messages (recipient_id) WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS public.done_together (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asker_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  other_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (char_length(slug) <= 120),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  CHECK (asker_id <> other_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS done_together_pair_idx
  ON public.done_together (least(asker_id, other_id), greatest(asker_id, other_id), slug);
CREATE INDEX IF NOT EXISTS done_together_asker_idx ON public.done_together (asker_id);
CREATE INDEX IF NOT EXISTS done_together_other_idx ON public.done_together (other_id);

-- Chat and shared stamps are for mates only. The friendship row is held while this is checked, so
-- ending it or blocking at the same moment can't let one more message through.
CREATE OR REPLACE FUNCTION public.mates_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE a uuid; b uuid;
BEGIN
  IF TG_TABLE_NAME = 'mate_messages' THEN a := NEW.sender_id; b := NEW.recipient_id;
  ELSE a := NEW.asker_id; b := NEW.other_id; END IF;
  PERFORM 1 FROM public.trail_mates t
    WHERE t.status = 'accepted' AND ((t.requester_id = a AND t.addressee_id = b) OR (t.requester_id = b AND t.addressee_id = a))
    FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_mates'; END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.mates_only() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS mates_only ON public.mate_messages;
CREATE TRIGGER mates_only BEFORE INSERT ON public.mate_messages FOR EACH ROW EXECUTE FUNCTION public.mates_only();
DROP TRIGGER IF EXISTS mates_only ON public.done_together;
CREATE TRIGGER mates_only BEFORE INSERT ON public.done_together FOR EACH ROW EXECUTE FUNCTION public.mates_only();

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('accepted', 'photo_like', 'review_like', 'photo_comment', 'review_comment', 'kudos', 'together_ask', 'together_yes')),
  -- What it's about: a friendship, photo, review, comment, moment or shared trip
  ref uuid NOT NULL,
  slug text CHECK (char_length(slug) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CHECK (user_id <> actor_id)
);
-- Liking, unliking and liking again tells someone once
CREATE UNIQUE INDEX IF NOT EXISTS notifications_once_idx ON public.notifications (user_id, actor_id, kind, ref);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_actor_idx ON public.notifications (actor_id);

CREATE TABLE IF NOT EXISTS public.trail_moments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (char_length(slug) <= 120),
  -- Set when it was done with a mate; the moment goes if the shared trip does
  together_id uuid REFERENCES public.done_together(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS trail_moments_trip_idx ON public.trail_moments (user_id, slug) WHERE together_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS trail_moments_together_idx ON public.trail_moments (together_id) WHERE together_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS trail_moments_user_idx ON public.trail_moments (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.kudos (
  moment_id uuid NOT NULL REFERENCES public.trail_moments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (moment_id, user_id)
);
CREATE INDEX IF NOT EXISTS kudos_user_idx ON public.kudos (user_id);

CREATE TABLE IF NOT EXISTS public.ask_me (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (char_length(slug) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, slug)
);
CREATE INDEX IF NOT EXISTS ask_me_slug_idx ON public.ask_me (slug);

CREATE TABLE IF NOT EXISTS public.company_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (char_length(slug) <= 120),
  -- The first day of the month they want to go
  month date NOT NULL CHECK (extract(day FROM month) = 1),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug)
);
CREATE INDEX IF NOT EXISTS company_posts_slug_idx ON public.company_posts (slug, month);

-- Chat messages and "looking for company" posts can be reported too
ALTER TABLE public.member_reports DROP CONSTRAINT IF EXISTS member_reports_kind_check;
ALTER TABLE public.member_reports ADD CONSTRAINT member_reports_kind_check
  CHECK (kind IN ('profile', 'request', 'photo', 'review', 'comment', 'message', 'company'));

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['mate_messages', 'done_together', 'notifications', 'trail_moments', 'kudos', 'ask_me', 'company_posts'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- Someone's chats: the latest message in each, and how many they haven't read
CREATE OR REPLACE FUNCTION public.mate_threads(p_me uuid)
RETURNS TABLE (other_id uuid, last_kind text, last_body text, last_mine boolean, last_at timestamptz, unread int)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT DISTINCT ON (x.other) x.other, x.kind, x.body, x.mine, x.created_at,
         (count(*) FILTER (WHERE NOT x.mine AND x.read_at IS NULL) OVER (PARTITION BY x.other))::int
  FROM (
    SELECT CASE WHEN m.sender_id = p_me THEN m.recipient_id ELSE m.sender_id END AS other,
           m.sender_id = p_me AS mine, m.kind, m.body, m.created_at, m.read_at, m.id
    FROM public.mate_messages m WHERE m.sender_id = p_me OR m.recipient_id = p_me
  ) x
  ORDER BY x.other, x.created_at DESC, x.id DESC
$$;
REVOKE EXECUTE ON FUNCTION public.mate_threads(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mate_threads(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
