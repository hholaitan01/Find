-- A provider sees a customer's name, and nothing else on their profile. The old policy opened
-- the whole row, so the phone, email and exact location came with it.
--
-- Each function takes a row, so the app can ask for `customer_name` next to that row's own
-- columns. Only the row's id is trusted: the rest is read again, so a made-up row returns nothing.
-- The arguments have no names on purpose: that keeps the functions out of the public API.

create or replace function public.customer_name(public.jobs)
returns text language sql stable security definer set search_path = '' as $$
  select p.full_name from public.jobs x join public.profiles p on p.id = x.seeker_id
  where x.id = $1.id and (x.seeker_id = auth.uid() or public.owns_provider(x.provider_id));
$$;

create or replace function public.customer_name(public.conversations)
returns text language sql stable security definer set search_path = '' as $$
  select p.full_name from public.conversations x join public.profiles p on p.id = x.seeker_id
  where x.id = $1.id and (x.seeker_id = auth.uid() or public.owns_provider(x.provider_id));
$$;

-- A provider asked to quote only learns the name once they have a chat or a job with the customer.
create or replace function public.customer_name(public.quote_requests)
returns text language sql stable security definer set search_path = '' as $$
  select p.full_name from public.quote_requests x join public.profiles p on p.id = x.seeker_id
  where x.id = $1.id and (x.seeker_id = auth.uid() or public.is_counterpart(x.seeker_id));
$$;

revoke execute on function public.customer_name(public.jobs), public.customer_name(public.conversations),
  public.customer_name(public.quote_requests) from public, anon;
grant execute on function public.customer_name(public.jobs), public.customer_name(public.conversations),
  public.customer_name(public.quote_requests) to authenticated;

drop policy "counterpart profile read" on public.profiles;
