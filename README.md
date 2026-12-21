# Elisha Sweets Management System (ESMS)

A responsive business management workspace for Elisha Sweets, Sri Lanka. Built with Next.js App Router, TypeScript, Tailwind CSS, Better Auth and Neon PostgreSQL.

## Product scope

- **Overview:** database-backed daily/monthly sales, outstanding credit, low-stock indicators and recent invoices.
- **Sales:** multi-product invoices, retail/wholesale classification, discounts, payment capture, customer credit-limit checks and full-invoice returns.
- **Purchases:** multi-line supplier receiving, supplier settlements and weighted-average inventory costing.
- **Products:** finished goods, raw materials and packaging with SKU, sale price, unit cost and reorder level.
- **Inventory:** warehouse balances, stock-in/stock-out adjustments, stock movement ledger and negative-stock protection.
- **Production:** recipes with up to eight ingredients, completed batches, ingredient consumption and finished-stock receipt.
- **Customers:** retail and wholesale accounts, opening balances, credit limits and outstanding balances.
- **Suppliers:** supplier directory.
- **Expenses Register:** detailed business expense records with category, description, payee/vendor, amount, date, payment method, receipt/reference number and notes; monthly and lifetime totals.
- **Finance:** customer collections, supplier settlements, expenses and refunds.
- **Routes:** delivery route creation and customer stop assignment.
- **Reports:** monthly sales, collections, expenses and estimated gross profit.
- **Security:** Better Auth sessions, owner/manager permission checks for sensitive writes, server-side database access and audit logs.

The app uses live PostgreSQL records. It does not seed or display fabricated business transactions.

## Stack and requirements

- Node.js 20.9+ (Node 22 LTS recommended)
- npm
- Neon PostgreSQL
- Next.js 16 / React 19 / TypeScript
- Better Auth

## Existing local installation

1. Pull the release branch (see the handoff instructions in ChatGPT).
2. Run `npm install`.
3. Keep your existing `.env` or `.env.local` private. Required values:
   - `DATABASE_URL`: Neon pooled PostgreSQL connection string.
   - `BETTER_AUTH_SECRET`: private random secret, at least 32 characters.
   - `BETTER_AUTH_URL`: local origin, e.g. `http://localhost:3000`.
   - `ESMS_ALLOW_SIGNUP=false`.
4. Apply the new SQL migrations in Neon in this exact order:
   - `db/migrations/0002_operational_core.sql`
   - `db/migrations/0003_purchasing.sql`
   - `db/migrations/0004_sales_returns.sql`
5. Start the app with `npm run dev` and sign in with your existing owner account.

The earlier Better Auth migration and `0001_business_schema.sql` should already be applied in the existing ESMS database. Do not recreate the owner account.

## Fresh database setup

For a completely new database, first run `npm run db:auth:migrate`, then apply `0001_business_schema.sql`, followed by migrations 0002, 0003, 0004 and 0005 in order. Create the first owner using `npm run create-owner` with the one-time environment variables. Do not put passwords in source files or commit environment files.

## Financial and stock integrity

- Money is stored as PostgreSQL `numeric`, not JavaScript floating-point columns.
- Sales, payments, returns, purchases, production and stock changes are written inside database transactions.
- Finalized sales keep unit-price and unit-cost snapshots.
- Stock movements are append-only operational records; stock balances are updated in the same transaction.
- A completed invoice return restores its stock and records a refund for the amount collected.
- Purchase receipts update weighted-average product cost.
- Customer credit limits are checked before a sale is committed.
- Sensitive writes are recorded in `audit_logs`.

## Important operating notes

- The current sales and purchase entry screens support up to five line items per transaction.
- Production recipes support up to eight ingredient lines.
- Returns currently process the complete invoice; partial line-level returns are not enabled.
- Stock is initially managed in the seeded **Main Warehouse** location.
- Owner-only staff provisioning, granular role/permission administration, password recovery, offline synchronization, barcode workflows, multi-warehouse transfers, delivery completion tracking, and automated end-to-end tests remain future work.
- Run lint, typecheck and production build locally before deploying. A passing compile does not replace testing business workflows against a non-production database.

## Security

Never commit `.env`, database URLs, passwords, Better Auth secrets, or production exports. Keep the Neon connection string server-side and use least-privilege credentials for production. All user input must be validated on the server; never rely on hidden form fields or client-side permissions.
