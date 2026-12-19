-- Notify the other party about cancellations, completions and proposed time changes.
create or replace function public.after_job_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  pr record;
  actor uuid := auth.uid();
  seeker_name text;
begin
  select * into pr from public.providers where id = new.provider_id;
  select coalesce(nullif(full_name, ''), 'Your customer') into seeker_name from public.profiles where id = new.seeker_id;
  if new.status is distinct from old.status then
    if new.status = 'pending' and pr.owner_id is not null then
      insert into public.notifications (user_id, title, body, link)
      values (pr.owner_id, 'New job request from ' || split_part(seeker_name, ' ', 1), new.description, '/jobs/' || new.id || '/provider');
    elsif new.status in ('accepted','declined') then
      insert into public.notifications (user_id, title, body, link)
      values (new.seeker_id,
        case when new.status = 'accepted' then 'Job agreed with ' else 'Request declined by ' end || pr.business_name,
        new.description, '/jobs/' || new.id);
    elsif new.status in ('cancelled','completed') then
      if actor = new.seeker_id and pr.owner_id is not null then
        insert into public.notifications (user_id, title, body, link)
        values (pr.owner_id, 'Job ' || new.status::text || ' by ' || split_part(seeker_name, ' ', 1), new.description, '/jobs/' || new.id || '/provider');
      elsif actor is distinct from new.seeker_id then
        insert into public.notifications (user_id, title, body, link)
        values (new.seeker_id, 'Job ' || new.status::text || ' by ' || pr.business_name, new.description, '/jobs/' || new.id);
      end if;
    end if;
  elsif new.proposed_time is distinct from old.proposed_time and new.proposed_time is not null then
    if actor = new.seeker_id and pr.owner_id is not null then
      insert into public.notifications (user_id, title, body, link)
      values (pr.owner_id, 'New time proposed', new.proposed_time, '/jobs/' || new.id || '/provider');
    elsif actor is distinct from new.seeker_id then
      insert into public.notifications (user_id, title, body, link)
      values (new.seeker_id, 'New time proposed', new.proposed_time, '/jobs/' || new.id);
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.after_job_change() from public, anon, authenticated;

alter table public.jobs add column if not exists proposed_by uuid references public.profiles(id) on delete set null;
