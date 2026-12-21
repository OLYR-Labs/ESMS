# ESMS Operational Release

Branch: `release/esms-complete`

## Included
- Responsive overview and module navigation for desktop and mobile.
- Live database views and create workflows for sales, purchases, products, inventory, production, customers, suppliers, finance and delivery routes.
- Multi-line sales invoices and supplier receipts (up to five lines per form).
- Customer credit-limit enforcement, stock availability checks, transactional stock movements and audit events.
- Weighted-average product cost on supplier receipts.
- Recipes with up to eight ingredients and production batch completion.
- Full-invoice return workflow with stock restoration and refund records.
- Dedicated Expenses Register with expense categories, payee/vendor, description, amount, date, payment method, receipt/reference number, notes, and month-to-date/all-time totals.
- Monthly sales, collections, expense and estimated gross-profit reporting.
- Session-aware sign-out, server-side role checks, loading and error states.

## Apply migrations
Apply these SQL files to the same Neon database, in order:
1. `db/migrations/0002_operational_core.sql`
2. `db/migrations/0003_purchasing.sql`
3. `db/migrations/0004_sales_returns.sql`
4. `db/migrations/0005_expense_register.sql`

The existing Better Auth schema and `0001_business_schema.sql` must already be present.

## Validation status
The GitHub Actions CI workflow is configured for lint, TypeScript checks and a production build. A green CI result and manual workflow testing against a non-production database are required before production deployment.

## Not included yet
Staff provisioning and fine-grained role administration, partial returns, barcode support, multi-warehouse transfers, offline sync, delivery completion scanning, advanced cash closing and automated end-to-end tests.
