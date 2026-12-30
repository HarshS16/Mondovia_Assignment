create or replace function public.verify_request_otp(p_request_id uuid, p_otp text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_reference_code text;
  v_otp_hash text;
  v_computed_hash text;
begin
  if not public.is_staff() then
    return false;
  end if;

  if p_otp is null or p_otp !~ '^[0-9]{4}$' then
    return false;
  end if;

  select reference_code, otp_hash
    into v_reference_code, v_otp_hash
  from public.service_requests
  where id = p_request_id;

  if v_reference_code is null or v_otp_hash is null then
    return false;
  end if;

  v_computed_hash := encode(
    digest(p_otp || ':' || v_reference_code, 'sha256'),
    'hex'
  );

  if v_computed_hash <> v_otp_hash then
    return false;
  end if;

  if exists (
    select 1
    from public.service_requests
    where id = p_request_id
      and otp_verified_at is not null
  ) then
    return true;
  end if;

  update public.service_requests
  set otp_verified_at = now(),
      otp_verified_by = auth.uid()
  where id = p_request_id;

  insert into public.audit_events (request_id, event_type, actor_id)
  values (p_request_id, 'otp_verified', auth.uid());

  return true;
end;
$$;
