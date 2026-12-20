-- Greeting, enquiry and job-update wording exactly as in the design.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.greet_conversation()'::regprocedure);
  execute replace(def, 'Tell me about the job and when you need it done.', 'Tell me about the job and your location.');

  def := pg_get_functiondef('public.after_message()'::regprocedure);
  execute replace(def,
    $r$values (pr.owner_id, 'New enquiry', left(new.body, 120)$r$,
    $r$values (pr.owner_id, (select coalesce(split_part(nullif(full_name, ''), ' ', 1), 'A customer') from public.profiles where id = cv.seeker_id) || ' sent an enquiry', left(new.body, 120)$r$);

  def := pg_get_functiondef('public.after_job_change()'::regprocedure);
  execute replace(def,
    $r$case when new.status = 'accepted' then 'Job agreed with ' else 'Request declined by ' end || pr.business_name,$r$,
    $r$'Job request update',$r$);
end $$;

update public.messages set body = 'Hi! Thanks for reaching out. Tell me about the job and your location.'
where body = 'Hi! Thanks for reaching out. Tell me about the job and when you need it done.';
