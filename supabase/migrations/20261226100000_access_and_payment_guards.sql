-- Close gaps in who can read job files, post reviews and edit messages, and stop a
-- customer cancelling for a full refund once paid work has started.

-- Job files. The old policy compared job_attachments.path with the attachment row's own
-- name column, so the owner and the provider saw nothing and a crafted row opened every file.
drop policy "attachments read members" on storage.objects;
create policy "attachments read members" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and exists (
    select 1 from public.job_attachments a join public.jobs j on j.id = a.job_id
    where a.path = objects.name
      and (j.seeker_id = (select auth.uid()) or public.owns_provider(j.provider_id))));

-- A row can only point at a file in the uploader's own folder, for that job.
drop policy "job attachments add" on public.job_attachments;
create policy "job attachments add" on public.job_attachments for insert to authenticated with check (
  uploader_id = (select auth.uid())
  and path like (select auth.uid())::text || '/' || job_id::text || '/%'
  and exists (select 1 from public.jobs j where j.id = job_attachments.job_id
    and (j.seeker_id = (select auth.uid()) or public.owns_provider(j.provider_id))));

-- Reviews: only for the provider who did that job, and never for your own business.
drop policy "reviews author create" on public.reviews;
create policy "reviews author create" on public.reviews for insert to authenticated with check (
  author_id = (select auth.uid())
  and not public.owns_provider(reviews.provider_id)
  and exists (select 1 from public.jobs j
    where j.id = reviews.job_id and j.provider_id = reviews.provider_id
      and j.seeker_id = (select auth.uid()) and j.status = 'completed'));

-- The name on a review comes from the author's profile, not from the app.
create or replace function public.set_review_author()
returns trigger language plpgsql security definer set search_path = '' as $$
declare n text;
begin
  if auth.uid() is null then return new; end if;
  select trim(full_name) into n from public.profiles where id = auth.uid();
  new.author_name := case when coalesce(n, '') = '' then 'Find customer'
    else trim(split_part(n, ' ', 1) || ' ' || left(split_part(n, ' ', 2), 1)) end;
  return new;
end $$;
create trigger reviews_author before insert on public.reviews for each row execute function public.set_review_author();
revoke execute on function public.set_review_author() from public, anon, authenticated;

-- Messages: the reader can mark the other side's messages as read. Nobody can edit the text.
revoke update on public.messages from anon, authenticated;
grant update (read_at) on public.messages to authenticated;
drop policy "messages mark read" on public.messages;
create policy "messages mark read" on public.messages for update to authenticated
  using (exists (select 1 from public.conversations c where c.id = messages.conversation_id
    and case when messages.from_provider then c.seeker_id = (select auth.uid()) else public.owns_provider(c.provider_id) end))
  with check (exists (select 1 from public.conversations c where c.id = messages.conversation_id
    and case when messages.from_provider then c.seeker_id = (select auth.uid()) else public.owns_provider(c.provider_id) end));

-- Once paid work has started the customer reports a problem instead of cancelling, so Find
-- decides who gets the money. The provider can still cancel, which refunds the customer.
create or replace function public.guard_started_job()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cancelled' and old.status = 'accepted' and old.progress = 'started'
     and auth.uid() = old.seeker_id
     and exists (select 1 from public.payments where job_id = old.id and status in ('held', 'disputed')) then
    raise exception 'work has started';
  end if;
  return new;
end $$;
create trigger jobs_guard_started before update on public.jobs for each row execute function public.guard_started_job();
revoke execute on function public.guard_started_job() from public, anon, authenticated;
