-- People without an account can like stories and photos too. Safe to run twice.
-- Each like belongs to a member (user_id) or to a visitor's browser (visitor_id, a random number the
-- browser makes up, see src/lib/visitor.ts). Visitors' likes count on the post but never towards
-- XP: member_activity() only counts likes from other members.

ALTER TABLE public.community_likes ADD COLUMN IF NOT EXISTS visitor_id uuid;
ALTER TABLE public.community_likes ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.community_likes DROP CONSTRAINT IF EXISTS community_likes_who_check;
ALTER TABLE public.community_likes ADD CONSTRAINT community_likes_who_check
  CHECK (num_nonnulls(user_id, visitor_id) = 1 AND (visitor_id IS NULL OR review_id IS NULL));

-- One like per browser per post
CREATE UNIQUE INDEX IF NOT EXISTS community_likes_photo_visitor_key ON public.community_likes (photo_id, visitor_id) WHERE visitor_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS community_likes_story_visitor_key ON public.community_likes (story_id, visitor_id) WHERE visitor_id IS NOT NULL;
COMMENT ON COLUMN public.community_likes.visitor_id IS 'A random number from the browser of someone without an account; says nothing about who they are';
