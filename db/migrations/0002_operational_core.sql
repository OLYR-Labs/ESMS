-- ESMS operational core schema.
-- Apply after 0001_business_schema.sql and Better Auth's migration.
-- All money is stored as numeric(14,2) in LKR. Quantities use numeric(14,3).

create extension if not exists pgcrypto;

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_person text,
  phone text,
  email text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  customer_type text not null default 'retail' check (customer_type in ('retail','wholesale')),
  name text not null,
  phone text,
  email text,
  address text,
  credit_limit numeric(14,2) not null default 0 check (credit_limit >= 0),
  opening_balance numeric(14,2) not null default 0,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  sku text unique,
  name text not null,
  description text,
  product_type text not null default 'finished' check (product_type in ('finished','raw_material','packaging')),
  unit text not null default 'piece',
  sale_price numeric(14,2) not null default 0 check (sale_price >= 0),
  cost_price numeric(14,2) not null default 0 check (cost_price >= 0),
  reorder_level numeric(14,3) not null default 0 check (reorder_level >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists stock_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  location_type text not null default 'warehouse' check (location_type in ('warehouse','shop','vehicle','production')),
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists inventory_balances (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  location_id uuid not null references stock_locations(id),
  quantity numeric(14,3) not null default 0,
  updated_at timestamptz not null default now(),
  unique(product_id, location_id)
);

create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  location_id uuid not null references stock_locations(id),
  movement_type text not null check (movement_type in ('opening','purchase','production_in','production_out','sale','sale_return','adjustment_in','adjustment_out','transfer_in','transfer_out','waste')),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost numeric(14,2) not null default 0 check (unit_cost >= 0),
  reference_type text,
  reference_id uuid,
  notes text,
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists recipes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null unique references products(id),
  batch_output numeric(14,3) not null check (batch_output > 0),
  output_unit text not null default 'piece',
  instructions text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists recipe_items (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid not null references products(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unique(recipe_id, ingredient_id)
);

create table if not exists production_batches (
  id uuid primary key default gen_random_uuid(),
  batch_number text not null unique,
  product_id uuid not null references products(id),
  location_id uuid not null references stock_locations(id),
  planned_quantity numeric(14,3) not null check (planned_quantity > 0),
  produced_quantity numeric(14,3) not null default 0 check (produced_quantity >= 0),
  waste_quantity numeric(14,3) not null default 0 check (waste_quantity >= 0),
  status text not null default 'planned' check (status in ('planned','in_progress','completed','cancelled')),
  production_date date not null default current_date,
  notes text,
  created_by text references "user"(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists production_consumption (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references production_batches(id) on delete cascade,
  ingredient_id uuid not null references products(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost numeric(14,2) not null default 0 check (unit_cost >= 0)
);

create table if not exists sales (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  customer_id uuid references customers(id),
  sale_date timestamptz not null default now(),
  sale_type text not null default 'retail' check (sale_type in ('retail','wholesale')),
  status text not null default 'completed' check (status in ('draft','completed','void','returned')),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  notes text,
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales(id) on delete cascade,
  product_id uuid not null references products(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  unit_cost numeric(14,2) not null default 0 check (unit_cost >= 0),
  line_total numeric(14,2) not null check (line_total >= 0)
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  payment_number text not null unique,
  customer_id uuid references customers(id),
  sale_id uuid references sales(id),
  payment_date timestamptz not null default now(),
  amount numeric(14,2) not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash','bank_transfer','card','cheque','other')),
  reference text,
  notes text,
  received_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  expense_number text not null unique,
  category text not null,
  description text not null,
  amount numeric(14,2) not null check (amount > 0),
  expense_date date not null default current_date,
  payment_method text not null default 'cash' check (payment_method in ('cash','bank_transfer','card','other')),
  supplier_id uuid references suppliers(id),
  notes text,
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists delivery_routes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists route_stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references delivery_routes(id) on delete cascade,
  customer_id uuid not null references customers(id),
  stop_order integer not null default 0,
  visit_notes text,
  unique(route_id, customer_id)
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

create index if not exists customers_name_idx on customers (lower(name));
create index if not exists products_type_active_idx on products (product_type, is_active);
create index if not exists stock_movements_product_date_idx on stock_movements (product_id, created_at desc);
create index if not exists stock_movements_location_date_idx on stock_movements (location_id, created_at desc);
create index if not exists sales_date_status_idx on sales (sale_date desc, status);
create index if not exists sales_customer_date_idx on sales (customer_id, sale_date desc);
create index if not exists payments_customer_date_idx on payments (customer_id, payment_date desc);
create index if not exists expenses_date_idx on expenses (expense_date desc);
create index if not exists production_date_status_idx on production_batches (production_date desc, status);
create index if not exists audit_logs_actor_created_idx on audit_logs (actor_id, created_at desc);
create index if not exists audit_logs_entity_idx on audit_logs (entity_type, entity_id);

-- A single default warehouse is created for the initial Elisha Sweets workspace.
insert into stock_locations (name, location_type)
values ('Main Warehouse', 'warehouse')
on conflict (name) do nothing;

create or replace function esms_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['suppliers','customers','products','recipes','production_batches'] loop
    execute format('drop trigger if exists %I_touch_updated_at on %I', t, t);
    execute format('create trigger %I_touch_updated_at before update on %I for each row execute function esms_touch_updated_at()', t, t);
  end loop;
end;
$$;
