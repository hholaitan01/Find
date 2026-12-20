-- Better search: everyday words mapped to services, typo-tolerant matching, ranking, saved searches.
create extension if not exists pg_trgm with schema extensions;

create table public.search_terms (
  term text primary key,
  category_slug text not null references public.categories(slug) on delete cascade
);
alter table public.search_terms enable row level security;
create policy "search terms public" on public.search_terms for select to anon, authenticated using (true);

insert into public.search_terms (term, category_slug) values
  ('nepa', 'electrician'), ('light', 'electrician'), ('no light', 'electrician'), ('wiring', 'electrician'), ('socket', 'electrician'),
  ('fuse', 'electrician'), ('inverter', 'electrician'), ('solar', 'electrician'), ('bulb', 'electrician'), ('prepaid meter', 'electrician'),
  ('gen', 'generator-repair'), ('generator', 'generator-repair'), ('gen no start', 'generator-repair'), ('gen service', 'generator-repair'),
  ('plug', 'generator-repair'), ('gen repair', 'generator-repair'),
  ('ac', 'ac-repair'), ('ac not cooling', 'ac-repair'), ('air condition', 'ac-repair'), ('aircon', 'ac-repair'), ('gas refill', 'ac-repair'), ('fridge', 'ac-repair'),
  ('pipe', 'plumber'), ('pipe leak', 'plumber'), ('leak', 'plumber'), ('toilet', 'plumber'), ('tap', 'plumber'), ('borehole', 'plumber'),
  ('water heater', 'plumber'), ('soakaway', 'plumber'), ('sink', 'plumber'),
  ('furniture', 'carpenter'), ('door', 'carpenter'), ('wardrobe', 'carpenter'), ('bed frame', 'carpenter'), ('kitchen cabinet', 'carpenter'),
  ('paint', 'painter'), ('screeding', 'painter'), ('pop', 'painter'), ('wallpaper', 'painter'),
  ('driver', 'driver-for-the-day'), ('chauffeur', 'driver-for-the-day'), ('airport pickup', 'car-hire-driver'), ('car hire', 'car-hire-driver'),
  ('moving', 'moving-haulage'), ('relocation', 'moving-haulage'), ('packing', 'moving-haulage'), ('truck', 'moving-haulage'),
  ('dispatch', 'dispatch-rider'), ('delivery', 'dispatch-rider'), ('errand', 'dispatch-rider'), ('okada', 'dispatch-rider'),
  ('logo', 'graphic-design'), ('flyer', 'graphic-design'), ('branding', 'graphic-design'), ('banner', 'graphic-design'),
  ('photographer', 'photography'), ('pictures', 'photography'), ('wedding photos', 'photography'), ('pre wedding', 'photography'),
  ('website', 'websites-apps'), ('app', 'websites-apps'), ('online store', 'websites-apps'),
  ('video', 'video-editing'), ('reels', 'video-editing'), ('youtube', 'video-editing'),
  ('cleaner', 'cleaning'), ('deep clean', 'cleaning'), ('post construction', 'cleaning'), ('house cleaning', 'cleaning'),
  ('caterer', 'catering'), ('small chops', 'catering'), ('jollof', 'catering'), ('party food', 'catering'), ('cook', 'catering'),
  ('dry cleaning', 'laundry'), ('washing', 'laundry'), ('ironing', 'laundry'),
  ('pest', 'fumigation'), ('cockroach', 'fumigation'), ('rat', 'fumigation'), ('bed bugs', 'fumigation'), ('termites', 'fumigation'),
  ('aso ebi', 'tailor'), ('aso-ebi', 'tailor'), ('sewing', 'tailor'), ('agbada', 'tailor'), ('senator', 'tailor'), ('alteration', 'tailor'), ('fashion designer', 'tailor'),
  ('makeup', 'hair-makeup'), ('mua', 'hair-makeup'), ('gele', 'hair-makeup'), ('braids', 'hair-makeup'), ('barbing', 'hair-makeup'),
  ('barber', 'hair-makeup'), ('wig', 'hair-makeup'), ('nails', 'hair-makeup'), ('lashes', 'hair-makeup')
on conflict do nothing;

create index providers_search_trgm on public.providers
  using gin ((business_name || ' ' || tagline || ' ' || about) extensions.gin_trgm_ops);

-- Ranked provider ids for a search. Text match decides who's in; rating, distance, reply speed and
-- verification decide the order.
create or replace function public.search_providers(
  p_q text default null, p_lat double precision default null, p_lng double precision default null,
  p_category text default null, p_urgent boolean default false, p_available boolean default false
) returns table (id uuid, score double precision)
language sql stable security invoker set search_path = public, extensions as $$
  with q as (select lower(trim(coalesce(p_q, ''))) as t),
  cats as (
    select distinct s.category_slug as slug from public.search_terms s, q
    where q.t <> '' and (q.t like '%' || s.term || '%' or s.term like '%' || q.t || '%' or extensions.similarity(s.term, q.t) > 0.45)
    union
    select c.slug from public.categories c, q
    where q.t <> '' and (lower(c.name) like '%' || q.t || '%' or q.t like '%' || lower(c.name) || '%' or extensions.similarity(lower(c.name), q.t) > 0.4)
  ),
  base as (
    select p.*,
      case when q.t = '' then 0 else
        greatest(
          case when extensions.word_similarity(q.t, lower(p.business_name || ' ' || p.tagline || ' ' || p.about)) >= 0.6
               then extensions.word_similarity(q.t, lower(p.business_name || ' ' || p.tagline || ' ' || p.about)) else 0 end,
          case when p.category_slug in (select slug from cats) then 0.9 else 0 end
        ) end as text_score,
      case when p_lat is null or p.lat is null then null else public.distance_m(p_lat, p_lng, p.lat, p.lng) end as metres
    from public.providers p, q
    where p.published
      and (p_category is null or p.category_slug = p_category)
      and (not p_urgent or (p.takes_urgent and not p.on_break))
      and (not p_available or (p.available_now and not p.on_break))
  )
  select b.id,
    (case when (select t from q) = '' then 0.5 else b.text_score end) * 3
    + b.rating / 5.0 * least(1, ln(b.review_count + 1) / ln(50))
    + case when b.metres is null then 0.3 else greatest(0, 1 - b.metres / 15000.0) end
    + greatest(0, 1 - b.reply_minutes / 120.0) * 0.5
    + case when b.verified then 0.4 else 0 end
    + case when b.available_now and not b.on_break then 0.3 else 0 end as score
  from base b
  where (select t from q) = '' or b.text_score >= 0.3
  order by score desc
  limit 60;
$$;
grant execute on function public.search_providers(text, double precision, double precision, text, boolean, boolean) to anon, authenticated;

-- Saved searches: get an alert when a new provider matches.
create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  q text,
  category_slug text references public.categories(slug) on delete cascade,
  label text not null,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now(),
  unique (user_id, label)
);
alter table public.saved_searches enable row level security;
create policy "saved searches own" on public.saved_searches for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.alert_saved_searches() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare s record;
begin
  if not new.published or (tg_op = 'UPDATE' and old.published) then return new; end if;
  for s in select * from public.saved_searches ss
    where ss.user_id <> coalesce(new.owner_id, '00000000-0000-0000-0000-000000000000')
      and (ss.category_slug is null or ss.category_slug = new.category_slug)
      and (ss.lat is null or new.lat is null or public.distance_m(ss.lat, ss.lng, new.lat, new.lng) < 15000)
  loop
    if s.q is null or exists (select 1 from public.search_providers(s.q, null, null, s.category_slug) r where r.id = new.id) then
      insert into public.notifications (user_id, title, body, link)
      values (s.user_id, 'New match for “' || s.label || '”', new.business_name || ' just joined Find in ' || new.location || '.', '/provider/' || new.slug);
    end if;
  end loop;
  return new;
end $$;
revoke execute on function public.alert_saved_searches() from public, anon, authenticated;
create trigger providers_saved_search_alert after insert or update of published on public.providers
  for each row execute function public.alert_saved_searches();
