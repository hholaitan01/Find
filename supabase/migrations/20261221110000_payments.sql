-- Pay through Find: money is held until the job is done, then paid out to the provider less Find's fee.

create type public.payment_status as enum ('pending', 'held', 'released', 'refunded', 'disputed', 'failed');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete restrict,
  payer_id uuid not null references public.profiles(id) on delete restrict,
  provider_id uuid not null references public.providers(id) on delete restrict,
  amount int not null check (amount > 0),        -- naira
  fee int not null default 0,                    -- Find's fee, naira
  status public.payment_status not null default 'pending',
  reference text unique not null,
  paid_at timestamptz,
  release_after timestamptz,                     -- automatic release if the customer doesn't respond
  released_at timestamptz,
  refunded_at timestamptz,
  dispute_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.payments (job_id);
create index on public.payments (provider_id);
create unique index payments_one_live_per_job on public.payments (job_id) where status in ('held', 'released', 'disputed');
create trigger payments_touch before update on public.payments for each row execute function public.touch_updated_at();

create table public.payout_accounts (
  provider_id uuid primary key references public.providers(id) on delete cascade,
  bank_code text not null,
  bank_name text not null,
  account_last4 text not null,
  account_name text not null,
  recipient_code text not null,
  updated_at timestamptz not null default now()
);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid unique not null references public.payments(id) on delete restrict,
  provider_id uuid not null references public.providers(id) on delete restrict,
  amount int not null,
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed')),
  transfer_code text,
  failure text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.payouts (provider_id, created_at desc);
create trigger payouts_touch before update on public.payouts for each row execute function public.touch_updated_at();

alter table public.payments enable row level security;
alter table public.payout_accounts enable row level security;
alter table public.payouts enable row level security;

-- Read-only to the two parties; all writes go through edge functions or the functions below.
create policy "payments parties read" on public.payments for select to authenticated
  using (payer_id = (select auth.uid()) or public.owns_provider(provider_id));
create policy "payout account own read" on public.payout_accounts for select to authenticated
  using (public.owns_provider(provider_id));
create policy "payouts own read" on public.payouts for select to authenticated
  using (public.owns_provider(provider_id));

alter publication supabase_realtime add table public.payments;

-- The customer can stop a release while Find looks into a problem.
create or replace function public.dispute_payment(p_job uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare pay record; pr record;
begin
  select * into pay from public.payments where job_id = p_job and status = 'held' and payer_id = auth.uid();
  if not found then raise exception 'no held payment for this job'; end if;
  update public.payments set status = 'disputed', dispute_reason = left(coalesce(p_reason, ''), 1000), release_after = null where id = pay.id;
  select * into pr from public.providers where id = pay.provider_id;
  if pr.owner_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (pr.owner_id, 'Payment on hold: customer reported a problem', left(coalesce(p_reason, ''), 120), '/jobs/' || p_job || '/provider');
  end if;
end $$;
revoke execute on function public.dispute_payment(uuid, text) from public, anon;
grant execute on function public.dispute_payment(uuid, text) to authenticated;

-- Job changes move the money: customer confirms → release; provider marks complete → release in 48 h
-- unless the customer reports a problem; cancellation → refund.
create or replace function public.after_job_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pay record;
begin
  if new.status is not distinct from old.status then return new; end if;
  select * into pay from public.payments where job_id = new.id and status = 'held';
  if not found then return new; end if;
  if new.status = 'completed' then
    if auth.uid() = new.seeker_id then
      perform private.call_function('payments', jsonb_build_object('action', 'release', 'payment_id', pay.id));
    else
      update public.payments set release_after = now() + interval '48 hours' where id = pay.id;
      insert into public.notifications (user_id, title, body, link)
      values (new.seeker_id, 'Is the work done?', 'Your payment is released to the provider in 48 hours unless you report a problem.', '/jobs/' || new.id);
    end if;
  elsif new.status = 'cancelled' then
    perform private.call_function('payments', jsonb_build_object('action', 'refund', 'payment_id', pay.id));
  end if;
  return new;
end $$;
create trigger jobs_payment after update on public.jobs for each row execute function public.after_job_payment();
revoke execute on function public.after_job_payment() from public, anon, authenticated;

-- A held payment fixes the job's price.
create or replace function public.guard_paid_job()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.price is distinct from old.price
     and exists (select 1 from public.payments where job_id = old.id and status in ('held', 'released', 'disputed')) then
    raise exception 'agreed job details cannot change';
  end if;
  return new;
end $$;
create trigger jobs_guard_paid before update on public.jobs for each row execute function public.guard_paid_job();
revoke execute on function public.guard_paid_job() from public, anon, authenticated;

-- Hourly: release payments whose 48-hour window has passed.
select cron.schedule('find-auto-release', '7 * * * *', $$
  select private.call_function('payments', jsonb_build_object('action', 'release', 'payment_id', id))
  from public.payments where status = 'held' and release_after is not null and release_after < now();
$$);
