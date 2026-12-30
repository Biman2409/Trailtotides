-- Adventure community photos for Trail to Tides

CREATE TABLE IF NOT EXISTS public.adventure_photos (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  slug text NOT NULL,
  user_id uuid NOT NULL,
  username text NOT NULL,
  avatar_id int,
  caption text DEFAULT '',
  url text NOT NULL,
  path text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_adventure_photos_slug ON public.adventure_photos(slug);

ALTER TABLE public.adventure_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read adventure_photos" ON public.adventure_photos;
CREATE POLICY "Public read adventure_photos"
  ON public.adventure_photos FOR SELECT USING (true);

DROP POLICY IF EXISTS "Auth insert adventure_photos" ON public.adventure_photos;
CREATE POLICY "Auth insert adventure_photos"
  ON public.adventure_photos FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Own delete adventure_photos" ON public.adventure_photos;
CREATE POLICY "Own delete adventure_photos"
  ON public.adventure_photos FOR DELETE
  USING (auth.uid() = user_id);
