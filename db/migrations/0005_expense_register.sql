-- ESMS expense register enhancements.
-- Apply after 0004_sales_returns.sql.

alter table expenses
  add column if not exists paid_to text,
  add column if not exists reference_number text;

create index if not exists expenses_date_idx on expenses(expense_date desc,created_at desc);
create index if not exists expenses_category_idx on expenses(category);
