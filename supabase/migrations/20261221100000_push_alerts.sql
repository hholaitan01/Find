-- Lock-screen alerts (Expo push) with SMS / WhatsApp backup for missed alerts.

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Server-only settings: the Edge Functions base URL and the secret the database uses to call them.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.settings (key text primary key, value text not null);
insert into private.settings (key, value) values
  ('functions_url', 'https://uzcmggptbvzlhbtevsag.supabase.co/functions/v1'),
  ('hook_secret', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (key) do nothing;

-- Edge functions (service role) check the secret the database sent them.
create or replace function public.hook_secret_ok(s text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.settings where key = 'hook_secret' and value = s);
$$;
revoke execute on function public.hook_secret_ok(text) from public, anon, authenticated;
grant execute on function public.hook_secret_ok(text) to service_role;

-- Call an edge function from the database.
create or replace function private.call_function(fn text, body jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare base text; secret text;
begin
  select value into base from private.settings where key = 'functions_url';
  select value into secret from private.settings where key = 'hook_secret';
  perform net.http_post(
    url := base || '/' || fn,
    body := body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', secret),
    timeout_milliseconds := 5000
  );
end $$;
revoke all on function private.call_function(text, jsonb) from public, anon, authenticated;

create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null default 'unknown',
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
create policy "push tokens own" on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.profiles
  add column sms_backup boolean not null default false,
  add column whatsapp_backup boolean not null default false;

alter table public.notifications
  add column important boolean not null default false,
  add column pushed_at timestamptz,
  add column fallback_sent_at timestamptz;
create index notifications_fallback_idx on public.notifications (created_at)
  where important and read_at is null and fallback_sent_at is null;

-- Enquiries, replies, job, quote and payment updates are worth a text if missed.
create or replace function public.classify_notification()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.important := coalesce(new.link, '') ~ '^/(chat|jobs|quotes|business/quotes)/';
  return new;
end $$;
create trigger notifications_classify before insert on public.notifications
  for each row execute function public.classify_notification();

create or replace function public.push_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.push_tokens where user_id = new.user_id)
     and exists (select 1 from public.profiles where id = new.user_id and notifications_enabled) then
    perform private.call_function('send-push', jsonb_build_object('notification_id', new.id));
  end if;
  return new;
end $$;
create trigger notifications_push after insert on public.notifications
  for each row execute function public.push_notification();

revoke execute on function public.classify_notification(), public.push_notification() from public, anon, authenticated;

-- Every minute: text people about important alerts still unread after 5 minutes.
select cron.schedule('find-notify-fallback', '* * * * *', $$
  select private.call_function('notify-fallback', '{}'::jsonb)
  where exists (
    select 1 from public.notifications n join public.profiles p on p.id = n.user_id
    where n.important and n.read_at is null and n.fallback_sent_at is null
      and n.created_at < now() - interval '5 minutes' and n.created_at > now() - interval '1 hour'
      and (p.sms_backup or p.whatsapp_backup) and p.phone is not null
  );
$$);
