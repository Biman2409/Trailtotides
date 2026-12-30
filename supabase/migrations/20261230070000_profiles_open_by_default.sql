-- Profiles are open to logged-in members unless their owner makes them private (Settings, or the box
-- at sign-up). Trail Mates and chat still ask for 18 or over first. Safe to run twice.

ALTER TABLE public.member_privacy ALTER COLUMN visibility SET DEFAULT 'public';
COMMENT ON TABLE public.member_privacy IS 'Members: who can open their profile, and which emails they want. Every profile gets a row, open to members until its owner says otherwise';

-- Every new profile gets its row. Without one a profile counts as private, so a slip never opens anything.
CREATE OR REPLACE FUNCTION public.add_member_privacy() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.member_privacy (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.add_member_privacy() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS add_member_privacy ON public.profiles;
CREATE TRIGGER add_member_privacy AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.add_member_privacy();

-- Members from before this who never chose. Whoever did choose keeps their choice.
INSERT INTO public.member_privacy (user_id)
SELECT p.id FROM public.profiles p JOIN auth.users u ON u.id = p.id ON CONFLICT (user_id) DO NOTHING;
