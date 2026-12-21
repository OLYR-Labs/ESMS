-- ESMS business foundation. Run after Better Auth's own schema migration.
-- Better Auth owns the "user" table and related authentication tables.

create extension if not exists pgcrypto;

create table if not exists business_settings (
  id uuid primary key default gen_random_uuid(),
  business_name text not null default 'Elisha Sweets',
  currency_code char(3) not null default 'LKR' check (currency_code = 'LKR'),
  time_zone text not null default 'Asia/Colombo',
  date_format text not null default 'DD/MM/YYYY',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  actor_id text references "user"(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_actor_created_idx
  on audit_logs (actor_id, created_at desc);
create index if not exists audit_logs_entity_idx
  on audit_logs (entity_type, entity_id);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists business_settings_set_updated_at on business_settings;
create trigger business_settings_set_updated_at
  before update on business_settings
  for each row execute function set_updated_at();

insert into business_settings (business_name)
select 'Elisha Sweets'
where not exists (select 1 from business_settings);
