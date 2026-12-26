-- Money that is owed gets there, even when a call to Paystack or to our own function is lost.

-- Paystack sends one transfer per reference. A retry after a timeout keeps the reference, so it
-- can't pay twice. Only a transfer Paystack says has failed gets a new attempt, and a new one.
alter table public.payouts add column attempt int not null default 1;

create or replace function private.notify_admins(p_title text, p_body text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link)
  select user_id, p_title, p_body, '/admin/verifications?tab=disputes' from public.admins;
$$;
revoke all on function private.notify_admins(text, text) from public, anon, authenticated;

-- Same as before, plus an alert to the people who decide the dispute.
create or replace function public.dispute_payment(p_job uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare pay record; pr record;
begin
  update public.payments set status = 'disputed', dispute_reason = left(coalesce(p_reason, ''), 1000), release_after = null
   where job_id = p_job and status = 'held' and payer_id = auth.uid() returning * into pay;
  if not found then raise exception 'no held payment for this job'; end if;
  select * into pr from public.providers where id = pay.provider_id;
  if pr.owner_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (pr.owner_id, 'Payment on hold: customer reported a problem', left(coalesce(p_reason, ''), 120), '/jobs/' || p_job || '/provider');
  end if;
  perform private.notify_admins('Payment dispute to decide', left(coalesce(p_reason, ''), 120));
end $$;

-- release_after = now() marks money as due, so the hourly run picks it up if this call is lost.
create or replace function public.after_job_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pay record;
begin
  if new.status is not distinct from old.status then return new; end if;
  select * into pay from public.payments where job_id = new.id and status = 'held';
  if not found then return new; end if;
  if new.status = 'completed' then
    if auth.uid() = new.seeker_id then
      update public.payments set release_after = now() where id = pay.id and status = 'held';
      perform private.call_function('payments', jsonb_build_object('action', 'release', 'payment_id', pay.id));
    else
      update public.payments set release_after = now() + interval '48 hours' where id = pay.id and status = 'held';
      insert into public.notifications (user_id, title, body, link)
      values (new.seeker_id, 'Is the work done?', 'Your payment is released to the provider in 48 hours unless you report a problem.', '/jobs/' || new.id);
    end if;
  elsif new.status = 'cancelled' then
    perform private.call_function('payments', jsonb_build_object('action', 'refund', 'payment_id', pay.id));
  end if;
  return new;
end $$;

create or replace function public.resolve_dispute(p_payment uuid, p_release boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_release then
    update public.payments set status = 'held', release_after = now() where id = p_payment and status = 'disputed';
    perform private.call_function('payments', jsonb_build_object('action', 'release', 'payment_id', p_payment));
  else
    perform private.call_function('payments', jsonb_build_object('action', 'refund', 'payment_id', p_payment));
  end if;
end $$;

-- Hourly: everything that is due and hasn't happened. The payments function skips what is
-- already done, so asking twice is safe. The 15 minutes leave room for a call still running.
create or replace function private.settle_payments()
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Release: the window has passed, or it was released and the payout was never written.
  perform private.call_function('payments', jsonb_build_object('action', 'release', 'payment_id', p.id))
  from public.payments p
  where (p.status = 'held' and p.release_after < now())
     or (p.status = 'released' and p.released_at < now() - interval '15 minutes'
         and not exists (select 1 from public.payouts o where o.payment_id = p.id));

  -- Refund: the job was cancelled, or a refund was started and Paystack never confirmed it.
  perform private.call_function('payments', jsonb_build_object('action', 'refund', 'payment_id', p.id))
  from public.payments p join public.jobs j on j.id = p.job_id
  where p.updated_at < now() - interval '15 minutes'
    and ((p.status = 'held' and j.status = 'cancelled' and p.release_after is null)
      or (p.status = 'refunded' and p.refunded_at is null));

  -- Payouts that are waiting, or that Paystack hasn't answered for.
  perform private.call_function('payments', jsonb_build_object('action', 'payouts', 'provider_id', o.provider_id))
  from (select distinct x.provider_id from public.payouts x
        join public.payout_accounts a on a.provider_id = x.provider_id
        where (x.status in ('queued', 'failed') and x.attempt <= 3)
           or (x.status = 'sending' and x.updated_at < now() - interval '15 minutes')) o;
end $$;
revoke all on function private.settle_payments() from public, anon, authenticated;
select cron.schedule('find-auto-release', '7 * * * *', 'select private.settle_payments()');
