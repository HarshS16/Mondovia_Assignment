create extension if not exists pgcrypto;

alter table public.service_requests
  add column if not exists reference_code text,
  add column if not exists otp_hash text,
  add column if not exists otp_verified_at timestamptz,
  add column if not exists otp_verified_by uuid references auth.users(id) on delete set null;

update public.service_requests
set reference_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
where reference_code is null;

alter table public.service_requests
  alter column reference_code set not null;

alter table public.service_requests
  add constraint service_requests_reference_code_key unique (reference_code);

alter table public.audit_events
  drop constraint if exists audit_events_event_type_check;

alter table public.audit_events
  add constraint audit_events_event_type_check
  check (event_type in ('status_changed', 'provider_assigned', 'provider_unassigned', 'otp_verified'));

create or replace function public.enforce_service_request_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.status is distinct from new.status then
    if old.status = 'closed' then
      raise exception 'closed requests cannot change status';
    end if;

    if not public.allowed_request_status_transition(old.status, new.status) then
      raise exception 'invalid status transition from % to %', old.status, new.status;
    end if;

    if new.status = 'closed' and new.otp_verified_at is null then
      raise exception 'customer OTP must be verified before closing';
    end if;
  end if;

  if old.status = 'closed'
     and new.assigned_provider_id is distinct from old.assigned_provider_id then
    raise exception 'closed requests cannot be assigned';
  end if;

  return new;
end;
$$;

create or replace function public.verify_request_otp(p_request_id uuid, p_otp text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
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

revoke all on function public.verify_request_otp(uuid, text) from public, anon;
grant execute on function public.verify_request_otp(uuid, text) to authenticated;

grant insert (reference_code, otp_hash) on public.service_requests to anon;
