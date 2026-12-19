revoke execute on function public.after_job_change(), public.after_message(), public.greet_conversation(),
  public.handle_new_user(), public.refresh_provider_rating(), public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.owns_provider(uuid), public.in_conversation(uuid) from public, anon;
grant execute on function public.owns_provider(uuid), public.in_conversation(uuid) to authenticated;
