-- Google sign-ups have no username step, so they get one from their Google name
-- ("Nishant Ingle" -> nishant_ingle) until they change it on the profile page.
-- Follows src/lib/username.ts: 3-20 lowercase letters, numbers, underscores.
-- Set on the auth metadata, which login and the availability check read;
-- handle_new_user() then copies it into public.profiles.
-- Safe to run more than once. Applied to production on 2026-12-29.
CREATE OR REPLACE FUNCTION public.default_google_username()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  base text;
  candidate text;
  n int := 1;
BEGIN
  IF coalesce(NEW.raw_user_meta_data ->> 'username', '') <> ''
     OR NOT (coalesce(NEW.raw_app_meta_data ->> 'provider', '') = 'google'
             OR coalesce(NEW.raw_app_meta_data -> 'providers', '[]'::jsonb) ? 'google') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    candidate := nullif(OLD.raw_user_meta_data ->> 'username', '');
    IF candidate IS NULL THEN
      SELECT p.username INTO candidate FROM public.profiles p WHERE p.id = NEW.id;
    END IF;
  END IF;

  IF candidate IS NULL THEN
    -- Split accents off their letters and drop them, then turn everything else into underscores
    base := lower(regexp_replace(
      normalize(coalesce(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''), NFKD),
      '[^ -~]', '', 'g'));
    base := trim(both '_' from left(trim(both '_' from regexp_replace(base, '[^a-z0-9]+', '_', 'g')), 20));
    IF length(base) < 3 THEN base := 'explorer'; END IF;

    candidate := base;
    WHILE EXISTS (SELECT 1 FROM public.profiles p WHERE lower(p.username) = candidate AND p.id <> NEW.id)
       OR EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.raw_user_meta_data ->> 'username') = candidate AND u.id <> NEW.id)
    LOOP
      n := n + 1;
      candidate := left(base, 19 - length(n::text)) || '_' || n;
    END LOOP;
  END IF;

  NEW.raw_user_meta_data := coalesce(NEW.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('username', candidate);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- A missing username must never stop someone signing in
  RAISE WARNING 'default_google_username: %', SQLERRM;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.default_google_username() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS default_google_username ON auth.users;
CREATE TRIGGER default_google_username
  BEFORE INSERT OR UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.default_google_username();
