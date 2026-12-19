-- Find core schema: profiles, providers, conversations, jobs, reviews, trust & safety.

create type public.account_role as enum ('seeker','provider','both');
create type public.job_status as enum ('draft','pending','accepted','declined','completed','cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  email text,
  role public.account_role not null default 'seeker',
  location text not null default 'Yaba, Lagos',
  notifications_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.categories (
  slug text primary key,
  name text not null,
  group_name text not null,
  icon text not null,
  sort int not null default 0
);

create table public.providers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references public.profiles(id) on delete cascade,
  slug text unique not null,
  business_name text not null,
  category_slug text not null references public.categories(slug),
  tagline text not null default '',
  about text not null default '',
  languages text not null default 'English',
  years_experience int not null default 0,
  jobs_done int not null default 0,
  starting_price int not null default 0,
  rating numeric(2,1) not null default 0,
  review_count int not null default 0,
  location text not null default 'Yaba, Lagos',
  distance_m int not null default 1000,
  available_now boolean not null default true,
  takes_urgent boolean not null default false,
  availability_note text not null default 'Message to agree a time.',
  reply_minutes int not null default 30,
  verified boolean not null default false,
  phone text not null default '+234 800 000 0000',
  background jsonb not null default '[]'::jsonb,
  service_area text not null default 'Lagos Mainland, up to 15 km',
  work_mode text not null default 'On-site visits',
  working_hours text not null default 'Mon–Sat, 8am–6pm',
  next_available text not null default 'Tomorrow, 10:00',
  pricing_kind text not null default 'Starting price',
  call_out_fee text not null default 'Inspection included within Yaba',
  on_break boolean not null default false,
  profile_views int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.provider_photos (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  image text not null,           -- 'asset:<key>' for bundled photos or a storage path
  title text not null default '',
  caption text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (seeker_id, provider_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  from_provider boolean not null default false,
  body text not null default '',
  attachment_path text,
  attachment_kind text check (attachment_kind in ('photo','document')),
  attachment_name text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete cascade,
  description text not null default '',
  price int,
  scheduled_for text,
  proposed_time text,
  location text,
  status public.job_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.job_attachments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  path text not null,
  kind text not null check (kind in ('photo','document')),
  name text not null,
  size_bytes int,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default '',
  job_id uuid unique references public.jobs(id) on delete set null,
  rating int not null check (rating between 1 and 5),
  body text not null default '',
  provider_reply text,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.blocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, provider_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete cascade,
  reason text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

create index on public.providers (category_slug);
create index on public.provider_photos (provider_id, sort);
create index on public.messages (conversation_id, created_at);
create index on public.jobs (seeker_id);
create index on public.jobs (provider_id);
create index on public.reviews (provider_id, created_at desc);
create index on public.notifications (user_id, created_at desc);
create index on public.conversations (provider_id);

-- helpers ------------------------------------------------------------------
create or replace function public.owns_provider(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.providers where id = p and owner_id = auth.uid());
$$;

create or replace function public.in_conversation(c uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations cv
    left join public.providers pr on pr.id = cv.provider_id
    where cv.id = c and (cv.seeker_id = auth.uid() or pr.owner_id = auth.uid())
  );
$$;

-- new auth user -> profile
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, phone, email, full_name)
  values (new.id, new.phone, new.email, coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- conversation greeting from provider
create or replace function public.greet_conversation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.messages (conversation_id, from_provider, body)
  values (new.id, true, 'Hi! Thanks for reaching out. Tell me about the job and when you need it done.');
  return new;
end $$;
create trigger on_conversation_created after insert on public.conversations
  for each row execute function public.greet_conversation();

-- message side effects: bump conversation, auto-reply for unclaimed sample providers, notify
create or replace function public.after_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cv record; pr record;
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  select * into cv from public.conversations where id = new.conversation_id;
  select * into pr from public.providers where id = cv.provider_id;
  if not new.from_provider then
    if pr.owner_id is null and new.body ilike '%starting price%' then
      insert into public.messages (conversation_id, from_provider, body)
      values (new.conversation_id, true,
        '₦' || to_char(pr.starting_price, 'FM999,999,999') || ' starting price. Share your job details for a quote.');
    elsif pr.owner_id is not null then
      insert into public.notifications (user_id, title, body, link)
      values (pr.owner_id, 'New enquiry', left(new.body, 120), '/chat/' || new.conversation_id);
    end if;
  else
    insert into public.notifications (user_id, title, body, link)
    values (cv.seeker_id, 'New reply from ' || split_part(pr.business_name,' ',1), left(new.body,120), '/chat/' || new.conversation_id);
  end if;
  return new;
end $$;
create trigger on_message_created after insert on public.messages
  for each row execute function public.after_message();

-- job status notifications + timestamps
create or replace function public.after_job_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pr record;
begin
  select * into pr from public.providers where id = new.provider_id;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'pending' and pr.owner_id is not null then
      insert into public.notifications (user_id, title, body, link)
      values (pr.owner_id, 'New job request', new.description, '/jobs/' || new.id || '/provider');
    elsif new.status in ('accepted','declined') then
      insert into public.notifications (user_id, title, body, link)
      values (new.seeker_id,
        case when new.status = 'accepted' then 'Job agreed with ' else 'Request declined by ' end || pr.business_name,
        new.description, '/jobs/' || new.id);
    end if;
  end if;
  return new;
end $$;
create trigger on_job_changed after update on public.jobs
  for each row execute function public.after_job_change();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger jobs_touch before update on public.jobs for each row execute function public.touch_updated_at();

-- keep provider rating in sync with reviews (replaced incrementally in a later migration)
create or replace function public.refresh_provider_rating()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pid uuid := coalesce(new.provider_id, old.provider_id);
begin
  update public.providers p set
    review_count = s.n,
    rating = coalesce(s.avg, 0)
  from (select count(*) n, round(avg(rating)::numeric, 1) avg from public.reviews where provider_id = pid) s
  where p.id = pid;
  return null;
end $$;
create trigger reviews_refresh after insert or update or delete on public.reviews
  for each row execute function public.refresh_provider_rating();

-- RLS ------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.providers enable row level security;
alter table public.provider_photos enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.jobs enable row level security;
alter table public.job_attachments enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

create policy "own profile read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = (select auth.uid()));

create policy "categories public" on public.categories for select to anon, authenticated using (true);

create policy "providers public" on public.providers for select to anon, authenticated using (published or owner_id = (select auth.uid()));
create policy "providers own insert" on public.providers for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "providers own update" on public.providers for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "photos public" on public.provider_photos for select to anon, authenticated using (true);
create policy "photos own write" on public.provider_photos for all to authenticated using (public.owns_provider(provider_id)) with check (public.owns_provider(provider_id));

create policy "conversations members" on public.conversations for select to authenticated
  using (seeker_id = (select auth.uid()) or public.owns_provider(provider_id));
create policy "conversations start" on public.conversations for insert to authenticated with check (seeker_id = (select auth.uid()));

create policy "messages members read" on public.messages for select to authenticated using (public.in_conversation(conversation_id));
create policy "messages members write" on public.messages for insert to authenticated with check (
  public.in_conversation(conversation_id) and (
    (not from_provider and exists (select 1 from public.conversations c where c.id = conversation_id and c.seeker_id = (select auth.uid())))
    or (from_provider and exists (select 1 from public.conversations c where c.id = conversation_id and public.owns_provider(c.provider_id)))
  ));
create policy "messages mark read" on public.messages for update to authenticated using (public.in_conversation(conversation_id));

create policy "jobs members read" on public.jobs for select to authenticated using (seeker_id = (select auth.uid()) or public.owns_provider(provider_id));
create policy "jobs seeker create" on public.jobs for insert to authenticated with check (seeker_id = (select auth.uid()));
create policy "jobs members update" on public.jobs for update to authenticated using (seeker_id = (select auth.uid()) or public.owns_provider(provider_id));

create policy "job attachments read" on public.job_attachments for select to authenticated using (
  exists (select 1 from public.jobs j where j.id = job_id and (j.seeker_id = (select auth.uid()) or public.owns_provider(j.provider_id))));
create policy "job attachments add" on public.job_attachments for insert to authenticated with check (
  uploader_id = (select auth.uid()) and exists (select 1 from public.jobs j where j.id = job_id and (j.seeker_id = (select auth.uid()) or public.owns_provider(j.provider_id))));

create policy "reviews public" on public.reviews for select to anon, authenticated using (true);
create policy "reviews author create" on public.reviews for insert to authenticated with check (
  author_id = (select auth.uid()) and exists (select 1 from public.jobs j where j.id = job_id and j.seeker_id = (select auth.uid()) and j.status = 'completed'));
create policy "reviews provider reply" on public.reviews for update to authenticated using (public.owns_provider(provider_id));

create policy "notifications own" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications own update" on public.notifications for update to authenticated using (user_id = (select auth.uid()));
create policy "notifications own delete" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

create policy "blocks own" on public.blocks for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "reports own create" on public.reports for insert to authenticated with check (user_id = (select auth.uid()));
create policy "reports own read" on public.reports for select to authenticated using (user_id = (select auth.uid()));

-- realtime
alter publication supabase_realtime add table public.messages, public.notifications, public.jobs;

-- storage
insert into storage.buckets (id, name, public) values ('provider-photos','provider-photos', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('attachments','attachments', false) on conflict do nothing;

create policy "provider photos upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'provider-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "provider photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'provider-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "attachments upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "attachments read members" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and exists (
    select 1 from public.job_attachments a join public.jobs j on j.id = a.job_id
    where a.path = name and (j.seeker_id = (select auth.uid()) or public.owns_provider(j.provider_id))));
