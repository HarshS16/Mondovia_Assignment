create or replace function public.find_open_duplicate(
  p_phone text,
  p_service_type text,
  p_within_days integer
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.service_requests
    where phone = p_phone
      and service_type = p_service_type
      and status <> 'closed'
      and created_at > now() - make_interval(days => p_within_days)
  );
$$;

revoke all on function public.find_open_duplicate(text, text, integer) from public;
grant execute on function public.find_open_duplicate(text, text, integer) to anon, authenticated;
