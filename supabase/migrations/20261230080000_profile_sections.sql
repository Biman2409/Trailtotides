-- Members can hide single sections of their profile. The wishlist keeps its own switch
-- (show_wishlist), because it starts hidden and the rest start shown. Safe to run twice.

ALTER TABLE public.member_privacy ADD COLUMN IF NOT EXISTS hidden text[] NOT NULL DEFAULT '{}'
  CONSTRAINT member_privacy_hidden_check CHECK (hidden <@ ARRAY['together', 'passport', 'ace', 'photos', 'reviews', 'stories']::text[]);
COMMENT ON COLUMN public.member_privacy.hidden IS 'Profile sections the owner has switched off for everyone else';
