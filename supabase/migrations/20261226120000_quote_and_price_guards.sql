-- What was agreed is what both sides saw: price, scope, place, time and quotes can't be
-- changed by one side on their own.

-- Jobs. The customer writes the request before sending it, and the provider accepts it as it
-- stands. A new time needs both: one side proposes it, the other accepts it.
create or replace function public.guard_job_terms()
returns trigger language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return new; end if; -- service role / internal
  if (uid <> old.seeker_id or old.status not in ('draft', 'declined')) and (new.price is distinct from old.price
     or new.description is distinct from old.description or new.location is distinct from old.location) then
    raise exception 'agreed job details cannot change';
  end if;
  if (uid <> old.seeker_id or old.status not in ('draft', 'declined'))
     and (new.scheduled_for is distinct from old.scheduled_for or new.scheduled_at is distinct from old.scheduled_at)
     and (old.proposed_by is null or old.proposed_by = uid or new.scheduled_for is distinct from old.proposed_time) then
    raise exception 'the other person needs to agree the new time';
  end if;
  -- A proposal belongs to whoever makes it.
  if new.proposed_time is null then
    new.proposed_by := null;
  elsif new.proposed_time is distinct from old.proposed_time or new.proposed_by is distinct from old.proposed_by then
    new.proposed_by := uid;
  end if;
  return new;
end $$;
create trigger jobs_guard_terms before update on public.jobs for each row execute function public.guard_job_terms();
revoke execute on function public.guard_job_terms() from public, anon, authenticated;

-- Quotes. A sent quote can be withdrawn, not rewritten, and only while it is still waiting.
revoke update on public.quotes from anon, authenticated;
grant update (status) on public.quotes to authenticated;
drop policy "quotes withdraw" on public.quotes;
create policy "quotes withdraw" on public.quotes for update to authenticated
  using (public.owns_provider(provider_id) and status = 'sent')
  with check (public.owns_provider(provider_id) and status = 'withdrawn');

-- Requests. The customer can close a request, not rewrite it under the quotes it already has.
revoke update on public.quote_requests from anon, authenticated;
grant update (status) on public.quote_requests to authenticated;
drop policy "requests close" on public.quote_requests;
create policy "requests close" on public.quote_requests for update to authenticated
  using (seeker_id = (select auth.uid()) and status = 'open')
  with check (seeker_id = (select auth.uid()) and status = 'closed');

-- Accepting: the same as before, and only until the request closes, as the app already says.
create or replace function public.accept_quote(p_quote uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare q record; r record; pr record; jid uuid;
begin
  select * into q from public.quotes where id = p_quote;
  if not found then raise exception 'quote not found'; end if;
  select * into r from public.quote_requests where id = q.request_id for update;
  if r.seeker_id is distinct from auth.uid() then raise exception 'not your request'; end if;
  -- Read the quote again under a lock, so one withdrawn a moment ago can't be accepted.
  select * into q from public.quotes where id = p_quote for update;
  if r.status <> 'open' or q.status <> 'sent' then raise exception 'quote no longer available'; end if;
  if r.expires_at <= now() then raise exception 'request has closed'; end if;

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
