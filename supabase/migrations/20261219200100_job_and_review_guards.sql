-- Enforce who may move a job between statuses, and what may change.
create or replace function public.guard_job_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  is_seeker boolean := uid is not null and uid = old.seeker_id;
  is_provider boolean := uid is not null and exists (select 1 from public.providers where id = old.provider_id and owner_id = uid);
  unclaimed boolean := not exists (select 1 from public.providers where id = old.provider_id and owner_id is not null);
begin
  if uid is null then return new; end if; -- service role / internal
  if new.seeker_id <> old.seeker_id or new.provider_id <> old.provider_id then
    raise exception 'job parties cannot change';
  end if;
  if new.status is distinct from old.status then
    if not (
      (is_seeker and old.status in ('draft','declined') and new.status = 'pending')
      or (is_seeker and old.status = 'declined' and new.status = 'draft')
      or ((is_seeker or is_provider) and old.status in ('draft','pending','accepted') and new.status = 'cancelled')
      or (is_provider and old.status = 'pending' and new.status in ('accepted','declined'))
      or ((is_seeker or is_provider) and old.status = 'accepted' and new.status = 'completed')
    ) then
      raise exception 'job status change not allowed';
    end if;
  end if;
  -- scope and price are fixed once the provider has accepted
  if old.status in ('accepted','completed','cancelled')
     and (new.description <> old.description or new.price is distinct from old.price or new.location is distinct from old.location) then
    raise exception 'agreed job details cannot change';
  end if;
  -- sample listings have nobody to respond, so requests are accepted automatically
  if new.status = 'pending' and unclaimed then
    new.status := 'accepted';
  end if;
  return new;
end $$;
create trigger jobs_guard before update on public.jobs for each row execute function public.guard_job_update();

-- New jobs always start as drafts.
create or replace function public.guard_job_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.status := 'draft';
  return new;
end $$;
create trigger jobs_guard_insert before insert on public.jobs for each row execute function public.guard_job_insert();

-- Providers may only add or edit their reply on a review.
create or replace function public.guard_review_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if new.rating <> old.rating or new.body <> old.body or new.author_id is distinct from old.author_id
     or new.provider_id <> old.provider_id or new.job_id is distinct from old.job_id or new.author_name <> old.author_name then
    raise exception 'only the provider reply can change';
  end if;
  return new;
end $$;
create trigger reviews_guard before update on public.reviews for each row execute function public.guard_review_update();

-- Notify the customer when the provider replies to their review.
create or replace function public.after_review_reply()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pr record;
begin
  if new.provider_reply is not null and new.provider_reply is distinct from old.provider_reply and new.author_id is not null then
    select * into pr from public.providers where id = new.provider_id;
    insert into public.notifications (user_id, title, body, link)
    values (new.author_id, pr.business_name || ' replied to your review', left(new.provider_reply, 120), '/provider/' || pr.slug);
  end if;
  return new;
end $$;
create trigger reviews_reply_notify after update on public.reviews for each row execute function public.after_review_reply();

-- Tell the provider about new reviews.
create or replace function public.after_review_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pr record;
begin
  select * into pr from public.providers where id = new.provider_id;
  if pr.owner_id is not null then
    insert into public.notifications (user_id, title, body, link)
    values (pr.owner_id, 'New ' || new.rating || '-star review', left(new.body, 120), '/business/reviews/' || new.id);
  end if;
  return new;
end $$;
create trigger reviews_insert_notify after insert on public.reviews for each row execute function public.after_review_insert();

revoke execute on function public.guard_job_update(), public.guard_job_insert(), public.guard_review_update(),
  public.after_review_reply(), public.after_review_insert() from public, anon, authenticated;
