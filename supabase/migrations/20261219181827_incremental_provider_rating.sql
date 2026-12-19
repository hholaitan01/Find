-- Update provider rating incrementally so seeded aggregates (e.g. 128 reviews) are preserved.
drop trigger reviews_refresh on public.reviews;
create or replace function public.refresh_provider_rating()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.providers set
      rating = round(((rating * review_count) + new.rating)::numeric / (review_count + 1), 1),
      review_count = review_count + 1
    where id = new.provider_id;
  elsif tg_op = 'DELETE' then
    update public.providers set
      rating = case when review_count <= 1 then 0 else round(((rating * review_count) - old.rating)::numeric / (review_count - 1), 1) end,
      review_count = greatest(review_count - 1, 0)
    where id = old.provider_id;
  end if;
  return null;
end $$;
create trigger reviews_refresh after insert or delete on public.reviews
  for each row execute function public.refresh_provider_rating();
