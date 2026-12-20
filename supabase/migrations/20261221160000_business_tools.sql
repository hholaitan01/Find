-- Business tools: daily profile views, an insights summary for providers, and local badges.

create table public.provider_view_days (
  provider_id uuid not null references public.providers(id) on delete cascade,
  day date not null,
  views int not null default 0,
  primary key (provider_id, day)
);
alter table public.provider_view_days enable row level security;
create policy "view days own" on public.provider_view_days for select to authenticated
  using (exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = (select auth.uid())));

create or replace function public.record_profile_view(p_provider uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.providers
     set profile_views = profile_views + 1
   where id = p_provider
     and published
     and (owner_id is null or owner_id is distinct from (select auth.uid()));
  if found then
    insert into public.provider_view_days (provider_id, day, views)
    values (p_provider, (now() at time zone 'Africa/Lagos')::date, 1)
    on conflict (provider_id, day) do update set views = public.provider_view_days.views + 1;
  end if;
end $$;
revoke all on function public.record_profile_view(uuid) from public;
grant execute on function public.record_profile_view(uuid) to anon, authenticated;

-- One summary for the signed-in provider over the last p_days days.
create or replace function public.provider_insights(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  pid uuid;
  since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
  result jsonb;
begin
  select id into pid from public.providers where owner_id = (select auth.uid());
  if pid is null then return null; end if;
  select jsonb_build_object(
    'days', p_days,
    'views', coalesce((select sum(views) from public.provider_view_days where provider_id = pid and day >= since::date), 0),
    'chats', (select count(*) from public.conversations where provider_id = pid and created_at >= since),
    'requests', (select count(*) from public.jobs where provider_id = pid and created_at >= since and status <> 'draft'),
    'accepted', (select count(*) from public.jobs where provider_id = pid and created_at >= since and status in ('accepted', 'completed')),
    'completed', (select count(*) from public.jobs where provider_id = pid and updated_at >= since and status = 'completed'),
    'quotes_sent', (select count(*) from public.quotes where provider_id = pid and created_at >= since),
    'quotes_won', (select count(*) from public.quotes where provider_id = pid and created_at >= since and status = 'accepted'),
    'earned', coalesce((select sum(amount - fee) from public.payments where provider_id = pid and status = 'released' and released_at >= since), 0),
    'held', coalesce((select sum(amount - fee) from public.payments where provider_id = pid and status = 'held'), 0),
    'agreed_value', coalesce((select sum(price) from public.jobs where provider_id = pid and updated_at >= since and status = 'completed'), 0),
    'new_reviews', (select count(*) from public.reviews where provider_id = pid and created_at >= since),
    'avg_rating', (select round(avg(rating)::numeric, 1) from public.reviews where provider_id = pid and created_at >= since),
    'by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date, 'views', coalesce(v.views, 0)) order by d)
      from generate_series((now() at time zone 'Africa/Lagos')::date - 13, (now() at time zone 'Africa/Lagos')::date, interval '1 day') d
      left join public.provider_view_days v on v.provider_id = pid and v.day = d::date
    ), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function public.provider_insights(int) from public, anon;
grant execute on function public.provider_insights(int) to authenticated;

-- "Top rated in {area}": the three best-rated providers in each area, with at least 10 reviews.
create or replace function public.top_rated_by_area()
returns table (provider_id uuid, area text)
language sql stable security invoker set search_path = '' as $$
  select id, area from (
    select p.id, split_part(p.location, ',', 1) as area,
      row_number() over (partition by split_part(p.location, ',', 1) order by p.rating desc, p.review_count desc) as rank
    from public.providers p
    where p.published and p.review_count >= 10 and p.rating >= 4.5
  ) ranked where rank <= 3;
$$;
grant execute on function public.top_rated_by_area() to anon, authenticated;
