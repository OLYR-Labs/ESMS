-- ESMS sales returns and customer refunds.
-- Apply after 0003_purchasing.sql.

create table if not exists sale_returns (
  id uuid primary key default gen_random_uuid(),
  return_number text not null unique,
  sale_id uuid not null references sales(id),
  return_date timestamptz not null default now(),
  reason text not null,
  total numeric(14,2) not null check (total >= 0),
  status text not null default 'processed' check (status in ('processed','void')),
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(sale_id)
);

create table if not exists sale_return_items (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references sale_returns(id) on delete cascade,
  sale_item_id uuid not null references sale_items(id),
  product_id uuid not null references products(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),
  line_total numeric(14,2) not null check (line_total >= 0)
);

create table if not exists refunds (
  id uuid primary key default gen_random_uuid(),
  refund_number text not null unique,
  sale_id uuid not null references sales(id),
  sale_return_id uuid not null references sale_returns(id),
  amount numeric(14,2) not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash','bank_transfer','card','other')),
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists sale_returns_date_idx on sale_returns(return_date desc);
