-- Before/after photos, bookable time slots, reminders and "on my way" progress.

alter table public.job_attachments add column stage text not null default 'other' check (stage in ('before', 'after', 'other'));
alter table public.provider_photos add column before_image text;

-- Weekly hours: days 0 (Sun) – 6 (Sat), start/end hour, slot length in minutes.
alter table public.providers add column availability jsonb not null default '{"days":[1,2,3,4,5,6],"start":8,"end":18,"slot":120}'::jsonb;
update public.providers set availability = '{"days":[1,2,3,4,5],"start":9,"end":17,"slot":120}' where working_hours = 'Mon–Fri, 9am–5pm';
update public.providers set availability = '{"days":[0,1,2,3,4,5,6],"start":8,"end":20,"slot":120}' where working_hours = 'Every day, by appointment';

alter table public.jobs
  add column scheduled_at timestamptz,
  add column progress text check (progress in ('on_the_way', 'arrived', 'started')),
  add column eta_minutes int,
  add column progress_at timestamptz,
  add column reminded_day boolean not null default false,
  add column reminded_hour boolean not null default false;
create index jobs_scheduled_idx on public.jobs (scheduled_at) where status = 'accepted';

-- Busy times for a provider over the next 8 days (times only, nothing about the jobs).
create or replace function public.provider_busy(p_provider uuid)
returns setof timestamptz language sql stable security definer set search_path = '' as $$
  select scheduled_at from public.jobs
  where provider_id = p_provider and status in ('pending', 'accepted') and scheduled_at between now() and now() + interval '8 days';
$$;
revoke execute on function public.provider_busy(uuid) from public;
grant execute on function public.provider_busy(uuid) to anon, authenticated;

-- Only the provider moves progress, only on an agreed job; the customer hears about each step.
create or replace function public.job_progress()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pr record; first_name text;
begin
  if new.progress is not distinct from old.progress then return new; end if;
  select * into pr from public.providers where id = new.provider_id;
  if auth.uid() is not null and auth.uid() is distinct from pr.owner_id then raise exception 'only the provider can update progress'; end if;
  if new.status <> 'accepted' and new.progress is not null then raise exception 'job is not agreed'; end if;
  new.progress_at := now();
  first_name := split_part(pr.business_name, ' ', 1);
  if new.progress is not null then
    insert into public.notifications (user_id, title, body, link)
    values (new.seeker_id,
      case new.progress
        when 'on_the_way' then first_name || ' is on the way'
        when 'arrived' then first_name || ' has arrived'
        else first_name || ' has started work' end,
      case when new.progress = 'on_the_way' and new.eta_minutes is not null then 'About ' || new.eta_minutes || ' minutes away.' else coalesce(new.description, '') end,
      '/jobs/' || new.id);
  end if;
  return new;
end $$;
create trigger jobs_progress before update on public.jobs for each row execute function public.job_progress();
revoke execute on function public.job_progress() from public, anon, authenticated;

-- A new time resets reminders.
create or replace function public.reset_reminders()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.scheduled_at is distinct from old.scheduled_at then
    new.reminded_day := false; new.reminded_hour := false;
  end if;
  return new;
end $$;
create trigger jobs_reset_reminders before update on public.jobs for each row execute function public.reset_reminders();
revoke execute on function public.reset_reminders() from public, anon, authenticated;

create or replace function private.send_job_reminders()
returns void language plpgsql security definer set search_path = '' as $$
declare j record; pr record; t text;
begin
  for j in select * from public.jobs where status = 'accepted' and scheduled_at is not null
           and not reminded_day and scheduled_at between now() + interval '23 hours' and now() + interval '25 hours' loop
    select * into pr from public.providers where id = j.provider_id;
    t := to_char(j.scheduled_at at time zone 'Africa/Lagos', 'HH24:MI');
    insert into public.notifications (user_id, title, body, link) values (j.seeker_id, 'Job tomorrow at ' || t, pr.business_name || ' • ' || left(j.description, 100), '/jobs/' || j.id);
    if pr.owner_id is not null then
      insert into public.notifications (user_id, title, body, link) values (pr.owner_id, 'Job tomorrow at ' || t, left(j.description, 120), '/jobs/' || j.id || '/provider');
    end if;
    update public.jobs set reminded_day = true where id = j.id;
  end loop;
  for j in select * from public.jobs where status = 'accepted' and scheduled_at is not null
           and not reminded_hour and scheduled_at between now() and now() + interval '75 minutes' loop
    select * into pr from public.providers where id = j.provider_id;
    insert into public.notifications (user_id, title, body, link) values (j.seeker_id, 'Your job starts in about an hour', pr.business_name || ' • ' || left(j.description, 100), '/jobs/' || j.id);
    if pr.owner_id is not null then
      insert into public.notifications (user_id, title, body, link) values (pr.owner_id, 'Job in about an hour', 'Tap “On my way” when you set off.', '/jobs/' || j.id || '/provider');
    end if;
    update public.jobs set reminded_hour = true, reminded_day = true where id = j.id;
  end loop;
end $$;
revoke all on function private.send_job_reminders() from public, anon, authenticated;
select cron.schedule('find-job-reminders', '*/15 * * * *', 'select private.send_job_reminders()');
