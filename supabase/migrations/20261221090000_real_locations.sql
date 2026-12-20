-- Real locations: area coordinates, provider/profile lat-lng, and protected provider columns.

create table public.areas (
  name text primary key,          -- 'Yaba, Lagos'
  lat double precision not null,
  lng double precision not null,
  sort int not null default 0
);
alter table public.areas enable row level security;
create policy "areas public" on public.areas for select to anon, authenticated using (true);

insert into public.areas (name, lat, lng, sort) values
 ('Yaba, Lagos', 6.5095, 3.3711, 1),
 ('Surulere, Lagos', 6.4969, 3.3481, 2),
 ('Ikeja, Lagos', 6.6018, 3.3515, 3),
 ('Lekki, Lagos', 6.4474, 3.4723, 4),
 ('Victoria Island, Lagos', 6.4281, 3.4219, 5),
 ('Ikoyi, Lagos', 6.4549, 3.4366, 6),
 ('Gbagada, Lagos', 6.5550, 3.3890, 7),
 ('Ajah, Lagos', 6.4678, 3.5711, 8),
 ('Maryland, Lagos', 6.5710, 3.3670, 9),
 ('Magodo, Lagos', 6.6200, 3.3800, 10),
 ('Festac, Lagos', 6.4660, 3.2830, 11),
 ('Apapa, Lagos', 6.4489, 3.3590, 12),
 ('Ikorodu, Lagos', 6.6194, 3.5105, 13),
 ('Oshodi, Lagos', 6.5550, 3.3430, 14);

alter table public.providers add column lat double precision, add column lng double precision;
alter table public.profiles add column lat double precision, add column lng double precision;

-- Great-circle distance in metres.
create or replace function public.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns int language sql immutable set search_path = '' as $$
  select case when lat1 is null or lat2 is null then null else
    round(2 * 6371000 * asin(sqrt(
      power(sin(radians(lat2 - lat1) / 2), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))::int end;
$$;

-- Seeded providers keep the distances shown in the design (measured from Yaba).
update public.providers p set lat = v.lat, lng = v.lng from (values
 ('kunle-woodworks', 6.51582, 3.37477),
 ('stitch-by-funke', 6.50142, 3.36814),
 ('emeka-power', 6.49736, 3.35654),
 ('flowfix-plumbing', 6.50519, 3.35919),
 ('ada-designs', 6.55344, 3.38720),
 ('brightwire', 6.55207, 3.38258)
) as v(slug, lat, lng) where p.slug = v.slug;

-- A provider's pin follows their location setting: the area centre, offset a little
-- (stable per provider) so businesses in the same area don't all sit on one point.
create or replace function public.provider_coords()
returns trigger language plpgsql set search_path = '' as $$
declare a record; h int;
begin
  if tg_op = 'INSERT' or new.location is distinct from old.location then
    if tg_op = 'UPDATE' and new.lat is distinct from old.lat then return new; end if; -- explicit pin wins
    select * into a from public.areas where name = new.location;
    if found then
      h := abs(hashtext(new.id::text));
      new.lat := a.lat + ((h % 1000) - 500) / 100000.0;
      new.lng := a.lng + (((h / 1000) % 1000) - 500) / 100000.0;
    end if;
  end if;
  return new;
end $$;
create trigger providers_coords before insert or update on public.providers
  for each row execute function public.provider_coords();

create or replace function public.profile_coords()
returns trigger language plpgsql set search_path = '' as $$
declare a record;
begin
  if tg_op = 'INSERT' or new.location is distinct from old.location then
    if tg_op = 'UPDATE' and new.lat is distinct from old.lat then return new; end if;
    select * into a from public.areas where name = new.location;
    if found then new.lat := a.lat; new.lng := a.lng; end if;
  end if;
  return new;
end $$;
create trigger profiles_coords before insert or update on public.profiles
  for each row execute function public.profile_coords();

update public.providers p set lat = a.lat, lng = a.lng from public.areas a where p.lat is null and a.name = p.location;
update public.profiles p set lat = a.lat, lng = a.lng from public.areas a where p.lat is null and a.name = p.location;

-- Owners may edit their listing, but not the numbers and badges Find earns or awards.
create or replace function public.guard_provider_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if; -- triggers, admin functions, service role
  if new.verified is distinct from old.verified
     or new.rating is distinct from old.rating
     or new.review_count is distinct from old.review_count
     or new.jobs_done is distinct from old.jobs_done
     or new.profile_views is distinct from old.profile_views
     or new.owner_id is distinct from old.owner_id then
    raise exception 'protected provider fields cannot change';
  end if;
  return new;
end $$;
create trigger providers_guard before update on public.providers
  for each row execute function public.guard_provider_update();

create or replace function public.guard_provider_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  new.verified := false; new.rating := 0; new.review_count := 0; new.jobs_done := 0; new.profile_views := 0;
  return new;
end $$;
create trigger providers_guard_insert before insert on public.providers
  for each row execute function public.guard_provider_insert();

-- Completed jobs count towards "jobs done".
create or replace function public.count_completed_job()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    update public.providers set jobs_done = jobs_done + 1 where id = new.provider_id;
  end if;
  return new;
end $$;
create trigger jobs_count_completed after update on public.jobs
  for each row execute function public.count_completed_job();

revoke execute on function public.provider_coords(), public.profile_coords(), public.guard_provider_update(),
  public.guard_provider_insert(), public.count_completed_job() from public, anon, authenticated;
