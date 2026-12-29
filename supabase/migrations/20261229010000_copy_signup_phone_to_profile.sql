-- The sign-up form saves an optional phone number on the login's metadata, but it never reached
-- public.profiles, so the admin dashboard and profile page showed none.
-- Safe to run more than once. Applied to production on 2026-12-29.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, username, phone, public_id)
  VALUES (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.email,
    new.raw_user_meta_data ->> 'username',
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    lpad(nextval('public.user_public_id_seq')::text, 4, '0')
  );
  RETURN new;
END;
$$;

UPDATE public.profiles p
SET phone = trim(u.raw_user_meta_data ->> 'phone')
FROM auth.users u
WHERE u.id = p.id
  AND coalesce(p.phone, '') = ''
  AND coalesce(trim(u.raw_user_meta_data ->> 'phone'), '') <> '';
