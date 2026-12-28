-- "Tell me if this changes" on a trek page: a trek (start_date null) or one of its start dates.
--
--   src/app/api/watches/route.ts      adds, lists and removes them for the signed-in user
--   src/app/api/cron/alerts/route.ts  compares each with `seen` once a day and emails what changed
--
-- Run this before setting NEXT_PUBLIC_TRIP_ALERTS=on.
-- Access rules (RLS): users read, add and delete only their own; the job uses the service role.

CREATE TABLE IF NOT EXISTS public.trip_watches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (char_length(slug) <= 100),
  start_date date,
  -- Prices and open dates per operator when last looked at (Snapshot in src/lib/tripAlerts.ts)
  seen jsonb NOT NULL DEFAULT '{}' CHECK (pg_column_size(seen) < 32000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS trip_watches_one_each ON public.trip_watches (user_id, slug, COALESCE(start_date, DATE '1970-01-01'));

ALTER TABLE public.trip_watches ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users read own trip watches" ON public.trip_watches FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Users add own trip watches" ON public.trip_watches FOR INSERT WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Users delete own trip watches" ON public.trip_watches FOR DELETE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
