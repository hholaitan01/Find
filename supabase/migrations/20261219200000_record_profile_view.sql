-- Count public profile views (owners viewing their own profile are not counted).
create or replace function public.record_profile_view(p_provider uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.providers
     set profile_views = profile_views + 1
   where id = p_provider
     and published
     and (owner_id is null or owner_id is distinct from (select auth.uid()));
$$;
revoke all on function public.record_profile_view(uuid) from public;
grant execute on function public.record_profile_view(uuid) to anon, authenticated;
