-- ESMS foundation: identity, roles, business settings and audit trail.
-- Apply using Supabase CLI or the SQL editor. Do not expose service-role credentials.

create extension if not exists pgcrypto;

create type public.app_role as enum ('owner', 'manager', 'sales_employee');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role public.app_role not null default 'sales_employee',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.business_settings (
  id uuid primary key default gen_random_uuid(),
  business_name text not null default 'Elisha Sweets',
  currency_code char(3) not null default 'LKR' check (currency_code = 'LKR'),
  time_zone text not null default 'Asia/Colombo',
  date_format text not null default 'DD/MM/YYYY',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index profiles_role_idx on public.profiles(role);
create index audit_logs_actor_created_idx on public.audit_logs(actor_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs(entity_type, entity_id);

-- New accounts are always created as sales employees. Owner privileges must be
-- assigned by a trusted administrator directly in the database, never by signup input.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'sales_employee'::public.app_role
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

create trigger business_settings_set_updated_at
  before update on public.business_settings
  for each row execute procedure public.set_updated_at();

create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = (select auth.uid()) and p.is_active = true
  limit 1;
$$;

alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.audit_logs enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Owners can read all profiles"
  on public.profiles for select
  to authenticated
  using ((select public.current_app_role()) = 'owner'::public.app_role);

-- No client-side profile update policy: role and active status are privileged fields.
-- Profile changes will be implemented through audited server-side admin operations.

create policy "Authenticated users can read business settings"
  on public.business_settings for select
  to authenticated
  using ((select public.current_app_role()) is not null);

create policy "Owners can manage business settings"
  on public.business_settings for all
  to authenticated
  using ((select public.current_app_role()) = 'owner'::public.app_role)
  with check ((select public.current_app_role()) = 'owner'::public.app_role);

create policy "Owners can read audit logs"
  on public.audit_logs for select
  to authenticated
  using ((select public.current_app_role()) = 'owner'::public.app_role);

-- Audit rows are intentionally not client-writable. Trusted server-side functions
-- will append audit records as business transactions are introduced.

insert into public.business_settings (business_name)
select 'Elisha Sweets'
where not exists (select 1 from public.business_settings);

-- Bootstrap the first owner only after creating that user through Supabase Auth:
-- update public.profiles set role = 'owner' where id = '<AUTH_USER_UUID>';
-- Run this statement manually in the Supabase SQL editor as project administrator.
