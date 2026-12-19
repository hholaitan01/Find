-- Providers can read the profile (name) of seekers they are talking to or working for.
create or replace function public.is_counterpart(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations c join public.providers p on p.id = c.provider_id
    where c.seeker_id = target and p.owner_id = auth.uid()
  ) or exists (
    select 1 from public.jobs j join public.providers p on p.id = j.provider_id
    where j.seeker_id = target and p.owner_id = auth.uid()
  );
$$;
revoke execute on function public.is_counterpart(uuid) from public, anon;
grant execute on function public.is_counterpart(uuid) to authenticated;
create policy "counterpart profile read" on public.profiles for select to authenticated using (public.is_counterpart(id));
