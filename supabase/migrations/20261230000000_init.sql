-- Mondovia Request Intake & Ops Console
-- Initial schema, access control, transition rules, and audit triggers.

create table if not exists public.staff_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'staff' check (role in ('staff', 'admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.providers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  phone text,
  service_areas text[] not null default '{}',
  languages text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  phone text not null check (char_length(phone) between 7 and 20),
  service_type text not null check (service_type in (
    'Home Cleaning',
    'Plumbing',
    'Electrical',
    'AC Repair',
    'Pest Control',
    'Other'
  )),
  city_area text not null check (char_length(city_area) between 2 and 120),
  preferred_date date not null,
  language text not null check (language in ('English', 'Hindi')),
  notes text check (notes is null or char_length(notes) <= 1000),
  status text not null default 'new' check (status in ('new', 'contacted', 'matched', 'closed')),
  assigned_provider_id uuid references public.providers(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.provider_assignments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete restrict,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  event_type text not null check (event_type in ('status_changed', 'provider_assigned', 'provider_unassigned')),
  from_status text check (from_status is null or from_status in ('new', 'contacted', 'matched', 'closed')),
  to_status text check (to_status is null or to_status in ('new', 'contacted', 'matched', 'closed')),
  from_provider_id uuid references public.providers(id) on delete set null,
  to_provider_id uuid references public.providers(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists service_requests_status_idx on public.service_requests(status);
create index if not exists service_requests_service_type_idx on public.service_requests(service_type);
create index if not exists service_requests_city_area_idx on public.service_requests(city_area);
create index if not exists service_requests_created_at_idx on public.service_requests(created_at desc);
create index if not exists service_requests_assigned_provider_idx on public.service_requests(assigned_provider_id);
create index if not exists provider_assignments_request_idx on public.provider_assignments(request_id);
create index if not exists provider_assignments_provider_idx on public.provider_assignments(provider_id);
create index if not exists provider_assignments_active_idx on public.provider_assignments(request_id) where ended_at is null;
create unique index if not exists provider_assignments_one_active_per_request
  on public.provider_assignments(request_id)
  where ended_at is null;
create index if not exists audit_events_request_idx on public.audit_events(request_id);
create index if not exists audit_events_created_at_idx on public.audit_events(created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.staff_profiles sp
    where sp.user_id = auth.uid()
      and sp.is_active
  );
$$;

create or replace function public.allowed_request_status_transition(from_status text, to_status text)
returns boolean
language sql
immutable
as $$
  select case
    when from_status = 'new' and to_status = 'contacted' then true
    when from_status = 'contacted' and to_status = 'matched' then true
    when from_status = 'matched' and to_status = 'closed' then true
    else false
  end;
$$;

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
  end if;

  if old.status = 'closed'
     and new.assigned_provider_id is distinct from old.assigned_provider_id then
    raise exception 'closed requests cannot be assigned';
  end if;

  return new;
end;
$$;

create or replace function public.service_requests_audit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid := auth.uid();
begin
  if old.status is distinct from new.status then
    insert into public.audit_events (
      request_id,
      event_type,
      from_status,
      to_status,
      actor_id
    ) values (
      new.id,
      'status_changed',
      old.status,
      new.status,
      actor_id
    );
  end if;

  if old.assigned_provider_id is distinct from new.assigned_provider_id then
    update public.provider_assignments
    set ended_at = now()
    where request_id = new.id
      and ended_at is null;

    if new.assigned_provider_id is not null then
      insert into public.provider_assignments (
        request_id,
        provider_id,
        assigned_by
      ) values (
        new.id,
        new.assigned_provider_id,
        actor_id
      );
    end if;

    insert into public.audit_events (
      request_id,
      event_type,
      from_provider_id,
      to_provider_id,
      actor_id
    ) values (
      new.id,
      case when new.assigned_provider_id is null then 'provider_unassigned' else 'provider_assigned' end,
      old.assigned_provider_id,
      new.assigned_provider_id,
      actor_id
    );
  end if;

  return new;
end;
$$;

drop trigger if exists service_requests_set_updated_at on public.service_requests;
create trigger service_requests_set_updated_at
before update on public.service_requests
for each row execute function public.set_updated_at();

drop trigger if exists service_requests_enforce_rules on public.service_requests;
create trigger service_requests_enforce_rules
before update on public.service_requests
for each row execute function public.enforce_service_request_rules();

drop trigger if exists service_requests_write_audit on public.service_requests;
create trigger service_requests_write_audit
after update on public.service_requests
for each row execute function public.service_requests_audit();

alter table public.staff_profiles enable row level security;
alter table public.providers enable row level security;
alter table public.service_requests enable row level security;
alter table public.provider_assignments enable row level security;
alter table public.audit_events enable row level security;

drop policy if exists staff_profiles_select_own on public.staff_profiles;
create policy staff_profiles_select_own
on public.staff_profiles
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists providers_staff_select on public.providers;
create policy providers_staff_select
on public.providers
for select
to authenticated
using (public.is_staff());

drop policy if exists service_requests_anon_insert on public.service_requests;
create policy service_requests_anon_insert
on public.service_requests
for insert
to anon
with check (status = 'new' and assigned_provider_id is null);

drop policy if exists service_requests_staff_select on public.service_requests;
create policy service_requests_staff_select
on public.service_requests
for select
to authenticated
using (public.is_staff());

drop policy if exists service_requests_staff_update on public.service_requests;
create policy service_requests_staff_update
on public.service_requests
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists provider_assignments_staff_select on public.provider_assignments;
create policy provider_assignments_staff_select
on public.provider_assignments
for select
to authenticated
using (public.is_staff());

drop policy if exists audit_events_staff_select on public.audit_events;
create policy audit_events_staff_select
on public.audit_events
for select
to authenticated
using (public.is_staff());

grant usage on schema public to anon, authenticated;

revoke all on public.staff_profiles from anon, authenticated;
revoke all on public.providers from anon, authenticated;
revoke all on public.service_requests from anon, authenticated;
revoke all on public.provider_assignments from anon, authenticated;
revoke all on public.audit_events from anon, authenticated;

grant select on public.staff_profiles to authenticated;
grant select on public.providers to authenticated;
grant select on public.provider_assignments to authenticated;
grant select on public.audit_events to authenticated;

grant insert (
  id,
  customer_name,
  phone,
  service_type,
  city_area,
  preferred_date,
  language,
  notes
) on public.service_requests to anon;

grant select on public.service_requests to authenticated;
grant update (status, assigned_provider_id, updated_at) on public.service_requests to authenticated;

revoke all on function public.is_staff() from public;
grant execute on function public.is_staff() to anon, authenticated;

create table if not exists public.request_rate_limits (
  id uuid primary key default gen_random_uuid(),
  rate_key text not null,
  created_at timestamptz not null default now()
);

create index if not exists request_rate_limits_key_created_idx
  on public.request_rate_limits(rate_key, created_at desc);

alter table public.request_rate_limits enable row level security;

create or replace function public.consume_request_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  recent_count integer;
begin
  if p_key is null or length(p_key) = 0 or p_limit <= 0 or p_window_seconds <= 0 then
    return false;
  end if;

  delete from public.request_rate_limits
  where created_at < now() - (p_window_seconds || ' seconds')::interval;

  select count(*)
  into recent_count
  from public.request_rate_limits
  where rate_key = p_key
    and created_at > now() - (p_window_seconds || ' seconds')::interval;

  if recent_count >= p_limit then
    return false;
  end if;

  insert into public.request_rate_limits (rate_key)
  values (p_key);

  return true;
end;
$$;

revoke all on public.request_rate_limits from anon, authenticated;
revoke all on function public.consume_request_rate_limit(text, integer, integer) from public;
grant execute on function public.consume_request_rate_limit(text, integer, integer) to anon, authenticated;
