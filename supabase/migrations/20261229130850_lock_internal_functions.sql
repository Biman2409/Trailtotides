-- Helpers nobody should call straight from the browser (applied to the live database 2026-12-29).
--   handle_new_user()             only runs as the sign-up trigger
--   is_match_group_member/owner() used by the Group Match access rules, for signed-in people only
-- is_admin() stays callable: the "Admin read all" rule on profiles runs it for every visitor.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_match_group_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_match_group_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_match_group_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_match_group_owner(uuid) TO authenticated, service_role;
