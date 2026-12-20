-- Quotes from several providers: one request goes to up to 10 nearby providers of that service.

create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  category_slug text not null references public.categories(slug),
  description text not null check (length(trim(description)) >= 10),
  location text not null,
  lat double precision,
  lng double precision,
  urgent boolean not null default false,
  budget int check (budget is null or budget > 0),
  status text not null default 'open' check (status in ('open', 'accepted', 'closed')),
  job_id uuid references public.jobs(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index on public.quote_requests (seeker_id, created_at desc);

create table public.quote_invites (
  request_id uuid not null references public.quote_requests(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete cascade,
  distance_m int,
  created_at timestamptz not null default now(),
  primary key (request_id, provider_id)
);
create index on public.quote_invites (provider_id, created_at desc);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.quote_requests(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete cascade,
  price int not null check (price > 0),
  available_time text not null,
  message text not null default '',
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  unique (request_id, provider_id)
);
create index on public.quotes (request_id);

alter table public.quote_requests enable row level security;
alter table public.quote_invites enable row level security;
alter table public.quotes enable row level security;

create or replace function public.invited_to(r uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.quote_invites i join public.providers p on p.id = i.provider_id
    where i.request_id = r and p.owner_id = auth.uid());
$$;
create or replace function public.owns_request(r uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.quote_requests where id = r and seeker_id = auth.uid());
$$;
revoke execute on function public.invited_to(uuid), public.owns_request(uuid) from public, anon;
grant execute on function public.invited_to(uuid), public.owns_request(uuid) to authenticated;

create policy "requests own" on public.quote_requests for select to authenticated
  using (seeker_id = (select auth.uid()) or public.invited_to(id));
create policy "requests create" on public.quote_requests for insert to authenticated
  with check (seeker_id = (select auth.uid()) and status = 'open');
create policy "requests close" on public.quote_requests for update to authenticated
  using (seeker_id = (select auth.uid())) with check (seeker_id = (select auth.uid()) and status in ('open', 'closed'));

create policy "invites read" on public.quote_invites for select to authenticated
  using (public.owns_provider(provider_id) or public.owns_request(request_id));

create policy "quotes read" on public.quotes for select to authenticated
  using (public.owns_provider(provider_id) or public.owns_request(request_id));
create policy "quotes send" on public.quotes for insert to authenticated
  with check (
    public.owns_provider(provider_id) and status = 'sent'
    and exists (select 1 from public.quote_invites i where i.request_id = quotes.request_id and i.provider_id = quotes.provider_id)
    and exists (select 1 from public.quote_requests r where r.id = quotes.request_id and r.status = 'open' and r.expires_at > now()));
create policy "quotes withdraw" on public.quotes for update to authenticated
  using (public.owns_provider(provider_id)) with check (public.owns_provider(provider_id) and status in ('sent', 'withdrawn'));

alter publication supabase_realtime add table public.quotes;

-- Fill coordinates and invite nearby providers; sample listings answer straight away.
create or replace function public.before_quote_request()
returns trigger language plpgsql set search_path = '' as $$
declare a record;
begin
  if new.lat is null then
    select * into a from public.areas where name = new.location;
    if found then new.lat := a.lat; new.lng := a.lng; end if;
  end if;
  if new.urgent then new.expires_at := now() + interval '6 hours'; end if;
  return new;
end $$;
create trigger quote_requests_before before insert on public.quote_requests
  for each row execute function public.before_quote_request();

create or replace function public.after_quote_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p record; cat text; area text := split_part(new.location, ',', 1);
begin
  select name into cat from public.categories where slug = new.category_slug;
  for p in
    select pr.*, public.distance_m(new.lat, new.lng, pr.lat, pr.lng) as d
    from public.providers pr
    where pr.category_slug = new.category_slug and pr.published and not pr.on_break
      and pr.owner_id is distinct from new.seeker_id
      and not exists (select 1 from public.blocks b where b.user_id = new.seeker_id and b.provider_id = pr.id)
      and (not new.urgent or pr.takes_urgent)
      and coalesce(public.distance_m(new.lat, new.lng, pr.lat, pr.lng), 0) <= 15000
    order by pr.verified desc, d nulls last
    limit 10
  loop
    insert into public.quote_invites (request_id, provider_id, distance_m) values (new.id, p.id, p.d);
    if p.owner_id is not null then
      insert into public.notifications (user_id, title, body, link)
      values (p.owner_id,
        case when new.urgent then 'Urgent quote request: ' else 'Quote request: ' end || coalesce(cat, 'a job') || ' in ' || area,
        left(new.description, 120), '/business/quotes/' || new.id);
    else
      insert into public.quotes (request_id, provider_id, price, available_time, message)
      values (new.id, p.id, p.starting_price,
        case when new.urgent and p.takes_urgent and p.available_now then 'Today, within 2 hours' else p.next_available end,
        'Hi! ' || p.tagline || ' Final price confirmed after I see the job.');
    end if;
  end loop;
  return new;
end $$;
create trigger quote_requests_after after insert on public.quote_requests
  for each row execute function public.after_quote_request();

create or replace function public.after_quote()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; pr record;
begin
  select * into r from public.quote_requests where id = new.request_id;
  select * into pr from public.providers where id = new.provider_id;
  insert into public.notifications (user_id, title, body, link)
  values (r.seeker_id, 'New quote: ₦' || to_char(new.price, 'FM999,999,999') || ' from ' || pr.business_name,
    coalesce(nullif(new.available_time, ''), 'See the details'), '/quotes/' || r.id);
  return new;
end $$;
create trigger quotes_after after insert on public.quotes for each row execute function public.after_quote();

-- Accepting a quote creates the agreed job and a conversation, and declines the others.
create or replace function public.accept_quote(p_quote uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare q record; r record; pr record; jid uuid;
begin
  select * into q from public.quotes where id = p_quote;
  if not found then raise exception 'quote not found'; end if;
  select * into r from public.quote_requests where id = q.request_id for update;
  if r.seeker_id is distinct from auth.uid() then raise exception 'not your request'; end if;
  if r.status <> 'open' or q.status <> 'sent' then raise exception 'quote no longer available'; end if;

  insert into public.jobs (seeker_id, provider_id, description, price, scheduled_for, location, status)
  values (r.seeker_id, q.provider_id, r.description, q.price, q.available_time,
          split_part(r.location, ',', 1) || ', Lagos • Address shared in chat', 'accepted')
  returning id into jid;

  update public.quotes set status = case when id = q.id then 'accepted' else 'declined' end
   where request_id = r.id and status = 'sent';
  update public.quote_requests set status = 'accepted', job_id = jid where id = r.id;
  insert into public.conversations (seeker_id, provider_id) values (r.seeker_id, q.provider_id) on conflict do nothing;

  select * into pr from public.providers where id = q.provider_id;
  if pr.owner_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (pr.owner_id, 'Your quote was accepted', left(r.description, 120), '/jobs/' || jid || '/provider');
  end if;
  insert into public.notifications (user_id, title, body, link)
  select p2.owner_id, 'Quote not chosen', 'The customer chose another provider this time.', '/business/quotes/' || r.id
  from public.quotes q2 join public.providers p2 on p2.id = q2.provider_id
  where q2.request_id = r.id and q2.id <> q.id and p2.owner_id is not null;
  return jid;
end $$;
revoke execute on function public.accept_quote(uuid) from public, anon;
grant execute on function public.accept_quote(uuid) to authenticated;

-- Job guards apply to people; Find's own functions (accept_quote) may create agreed jobs.
create or replace function public.guard_job_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  new.status := 'draft';
  return new;
end $$;

revoke execute on function public.before_quote_request(), public.after_quote_request(), public.after_quote() from public, anon, authenticated;
