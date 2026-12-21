-- Feature use: what visitors do on the site that page views don't show (opening the 3D trail,
-- downloading a GPX file, asking Compass on the map, picking a search result...).
--
--   track() in src/lib/analytics.ts   sends the event with navigator.sendBeacon
--   /api/event                        checks it and adds a row (server, service role)
--
-- No user id, IP or anything else that says who did it: the event name, the page path and a few
-- small properties (slug, which button) only. Book clicks stay in outbound_clicks.
--
-- Access rules (RLS): on, with no policies, so only the service role can read or write.

CREATE TABLE IF NOT EXISTS public.site_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  event text NOT NULL CHECK (event ~ '^[a-z][a-z0-9_]{0,49}$'),
  path text CHECK (path IS NULL OR char_length(path) <= 200),
  props jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (pg_column_size(props) <= 2000)
);
CREATE INDEX IF NOT EXISTS site_events_created_idx ON public.site_events (created_at DESC);
CREATE INDEX IF NOT EXISTS site_events_event_idx ON public.site_events (event, created_at DESC);

ALTER TABLE public.site_events ENABLE ROW LEVEL SECURITY;
