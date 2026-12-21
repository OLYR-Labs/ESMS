-- ESMS initial schema for Neon PostgreSQL + Better Auth.
-- Run once against a new ESMS database. Keep DATABASE_URL private.

create table if not exists "user" (
  id text primary key,
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  "createdAt" timestamp not null default now(),
  "updatedAt" timestamp not null default now(),
  role text not null default 'sales_employee'
    check (role in ('owner', 'manager', 'sales_employee')),
  "isActive" boolean not null default true
);

create table if not exists "session" (
  id text primary key,
  "expiresAt" timestamp not null,
  token text not null unique,
  "createdAt" timestamp not null default now(),
  "updatedAt" timestamp not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user"(id) on delete cascade
);
create index if not exists session_user_id_idx on "session" ("userId");

create table if not exists "account" (
  id text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user"(id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamp,
  "refreshTokenExpiresAt" timestamp,
  scope text,
  password text,
  "createdAt" timestamp not null default now(),
  "updatedAt" timestamp not null
);
create index if not exists account_user_id_idx on "account" ("userId");
create unique index if not exists account_provider_account_idx
  on "account" ("providerId", "accountId");

create table if not exists "verification" (
  id text primary key,
  identifier text not null,
  value text not null,
  "expiresAt" timestamp not null,
  "createdAt" timestamp default now(),
  "updatedAt" timestamp default now()
);
create index if not exists verification_identifier_idx on "verification" (identifier);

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

create trigger business_settings_set_updated_at
  before update on business_settings
  for each row execute function set_updated_at();

insert into business_settings (business_name)
select 'Elisha Sweets'
where not exists (select 1 from business_settings);
