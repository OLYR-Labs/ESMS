-- ESMS purchasing and supplier settlement extension.
-- Apply after 0002_operational_core.sql.

create table if not exists purchases (
  id uuid primary key default gen_random_uuid(),
  purchase_number text not null unique,
  supplier_id uuid references suppliers(id),
  purchase_date timestamptz not null default now(),
  status text not null default 'received' check (status in ('draft','received','void')),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  notes text,
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references purchases(id) on delete cascade,
  product_id uuid not null references products(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),
  line_total numeric(14,2) not null check (line_total >= 0)
);

create table if not exists supplier_payments (
  id uuid primary key default gen_random_uuid(),
  payment_number text not null unique,
  supplier_id uuid references suppliers(id),
  purchase_id uuid references purchases(id),
  payment_date timestamptz not null default now(),
  amount numeric(14,2) not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash','bank_transfer','card','cheque','other')),
  reference text,
  received_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists purchases_date_idx on purchases(purchase_date desc);
create index if not exists purchases_supplier_date_idx on purchases(supplier_id,purchase_date desc);
create index if not exists supplier_payments_date_idx on supplier_payments(payment_date desc);
