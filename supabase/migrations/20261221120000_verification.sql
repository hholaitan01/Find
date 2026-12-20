-- Real verification: identity (NIN + selfie + ID photo) and trade certificates, reviewed by Find admins.

create table public.admins (user_id uuid primary key references public.profiles(id) on delete cascade, created_at timestamptz not null default now());
alter table public.admins enable row level security;
create policy "admins see themselves" on public.admins for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.providers
  add column id_verified boolean not null default false,
  add column trade_verified boolean not null default false,
  add column verified_at timestamptz;

-- Seeded listings: verified ones have a reviewed ID; BrightWire (COREN) and Emeka (Mikano) have trade papers.
update public.providers set id_verified = verified, verified_at = case when verified then now() end;
update public.providers set trade_verified = true where slug in ('brightwire', 'emeka-power');

-- The new badge columns are protected like the old one.
create or replace function public.guard_provider_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if new.verified is distinct from old.verified
     or new.id_verified is distinct from old.id_verified
     or new.trade_verified is distinct from old.trade_verified
     or new.verified_at is distinct from old.verified_at
     or new.rating is distinct from old.rating
     or new.review_count is distinct from old.review_count
     or new.jobs_done is distinct from old.jobs_done
     or new.profile_views is distinct from old.profile_views
     or new.owner_id is distinct from old.owner_id then
    raise exception 'protected provider fields cannot change';
  end if;
  return new;
end $$;
create or replace function public.guard_provider_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  new.verified := false; new.id_verified := false; new.trade_verified := false; new.verified_at := null;
  new.rating := 0; new.review_count := 0; new.jobs_done := 0; new.profile_views := 0;
  return new;
end $$;

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  nin_last4 text not null,
  nin_hash text not null,                       -- HMAC of the NIN; the number itself is never stored
  selfie_path text not null,
  id_doc_path text not null,
  certificate_path text,
  certificate_kind text,
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected')),
  auto_check jsonb,
  reviewer_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index on public.verification_requests (provider_id, created_at desc);
create index on public.verification_requests (status, created_at);
alter table public.verification_requests enable row level security;
-- Inserted by the verify-identity edge function; owners and admins can read.
create policy "verification own read" on public.verification_requests for select to authenticated
  using (public.owns_provider(provider_id) or public.is_admin());

insert into storage.buckets (id, name, public) values ('verification', 'verification', false) on conflict do nothing;
create policy "verification upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'verification' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "verification read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'verification' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));

-- Admin decision: sets the public badges and tells the provider.
create or replace function public.review_verification(p_request uuid, p_approve boolean, p_trade boolean, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare r record; pr record;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select * into r from public.verification_requests where id = p_request for update;
  if not found then raise exception 'request not found'; end if;
  update public.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewer_note = nullif(trim(coalesce(p_note, '')), ''), reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request;
  select * into pr from public.providers where id = r.provider_id;
  if p_approve then
    update public.providers
       set id_verified = true, verified = true, verified_at = now(),
           trade_verified = trade_verified or (p_trade and r.certificate_path is not null)
     where id = r.provider_id;
  end if;
  if pr.owner_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (pr.owner_id,
      case when p_approve then 'You’re verified' else 'Verification needs another look' end,
      case when p_approve then 'Your Verified badge now shows on your profile.'
           else coalesce(nullif(trim(p_note), ''), 'Check your photos and details, then try again.') end,
      '/business/verify');
  end if;
end $$;
revoke execute on function public.review_verification(uuid, boolean, boolean, text) from public, anon;
grant execute on function public.review_verification(uuid, boolean, boolean, text) to authenticated;

-- Admins decide disputed payments: pay the provider or refund the customer.
create policy "payments admin read" on public.payments for select to authenticated using (public.is_admin());
create or replace function public.resolve_dispute(p_payment uuid, p_release boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_release then
    update public.payments set status = 'held' where id = p_payment and status = 'disputed';
    perform private.call_function('payments', jsonb_build_object('action', 'release', 'payment_id', p_payment));
  else
    perform private.call_function('payments', jsonb_build_object('action', 'refund', 'payment_id', p_payment));
  end if;
end $$;
revoke execute on function public.resolve_dispute(uuid, boolean) from public, anon;
grant execute on function public.resolve_dispute(uuid, boolean) to authenticated;

-- Admins can see providers' and customers' names on what they review.
create policy "profiles admin read" on public.profiles for select to authenticated using (public.is_admin());
