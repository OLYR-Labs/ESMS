# Elisha Sweets Management System (ESMS)

A production-oriented business management platform for Elisha Sweets, Sri Lanka.

## Stack
- Next.js App Router, React and TypeScript
- Tailwind CSS v4
- Neon-hosted PostgreSQL
- Better Auth for email/password authentication and sessions
- PostgreSQL access through a server-only `pg` connection pool
- Vercel deployment target

## Requirements
- Node.js 20.9 or newer
- npm
- A Neon PostgreSQL project

## Local development
1. Clone this repository.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `DATABASE_URL` to the Neon pooled connection string, `BETTER_AUTH_SECRET` to a cryptographically random secret of at least 32 characters, and `BETTER_AUTH_URL` to the app's origin.
5. Run `npm run db:auth:migrate` to create the Better Auth tables from the current auth configuration.
6. Run the SQL in `db/migrations/0001_business_schema.sql` against the same Neon database.
7. Create the first owner account using the one-time bootstrap procedure below.
8. Start the app with `npm run dev`.

## Environment variables
- `DATABASE_URL`: Neon PostgreSQL pooled connection string. Keep it server-side; never prefix it with `NEXT_PUBLIC_`.
- `BETTER_AUTH_SECRET`: private signing/encryption secret. Generate a unique value for each environment.
- `BETTER_AUTH_URL`: canonical application origin, such as `http://localhost:3000` during local development.
- `ESMS_ALLOW_SIGNUP`: set to `true` only for the one-time owner bootstrap, then remove it. Sign-up is disabled by default.

Never commit database URLs, passwords, or authentication secrets.

## First owner setup
1. Complete the database setup above.
2. Temporarily set `ESMS_ALLOW_SIGNUP=true` in your local environment.
3. On Windows PowerShell, run:
   ```powershell
   $env:ESMS_ALLOW_SIGNUP="true"
   $env:OWNER_NAME="Elisha Sweets Owner"
   $env:OWNER_EMAIL="your-email@example.com"
   $env:OWNER_PASSWORD="use-a-unique-strong-password"
   npm run create-owner
   Remove-Item Env:ESMS_ALLOW_SIGNUP
   Remove-Item Env:OWNER_NAME
   Remove-Item Env:OWNER_EMAIL
   Remove-Item Env:OWNER_PASSWORD
   ```
   On macOS/Linux, run:
   ```bash
   ESMS_ALLOW_SIGNUP=true OWNER_NAME="Elisha Sweets Owner" OWNER_EMAIL="your-email@example.com" OWNER_PASSWORD="use-a-unique-strong-password" npm run create-owner
   ```
4. The script creates the Better Auth account and assigns the owner role directly in PostgreSQL.
5. Restart the app. Public registration is disabled by default unless `ESMS_ALLOW_SIGNUP=true` is explicitly set.
6. Later staff accounts must be created through an owner-only, audited user-management workflow (not yet implemented).

## Database and authorization
- Neon provides managed PostgreSQL; Better Auth owns authentication/session tables.
- Business data is accessed only through server-side application code using the private database connection.
- Do not expose the Neon connection string to the browser.
- Every server action/API route must enforce role and active-account checks. Neon does not automatically provide the Supabase-style RLS layer used in the previous draft; authorization is enforced in application code and must be tested at every server boundary.
- Use database constraints and transactions for financial integrity. Use separate least-privilege database credentials for production application access and migrations where practical.

## Current implementation status
- Next.js/TypeScript/Tailwind project scaffold.
- Neon PostgreSQL connection pool and Better Auth server/client integration.
- Email/password sign-in screen and session-aware Next.js proxy.
- Better Auth schema migration command and initial business schema migration.
- Server-side role guard helpers.
- Initial responsive dashboard shell and web app manifest.

Not yet implemented or verified: owner/staff administration UI, password recovery, business modules, financial transaction functions, automated tests, real database-backed dashboard figures, service worker/offline sync, production deployment and backup recovery testing.

## Financial integrity principles
- Store money as PostgreSQL `numeric`, never floating-point.
- Preserve selling-price and unit-cost snapshots on finalized sale items.
- Store payments independently from invoices.
- Use atomic database transactions and idempotency keys for financial writes.
- Correct finalized transactions through auditable reversals, not silent edits.
