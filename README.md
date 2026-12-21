# Elisha Sweets Management System (ESMS)

A production-oriented business management platform for Elisha Sweets, Sri Lanka.

## Stack
- Next.js App Router, React and TypeScript
- Tailwind CSS v4
- Neon-hosted PostgreSQL
- Better Auth for email/password authentication and sessions
- PostgreSQL access through the server-only `pg` connection pool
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
5. Run the SQL migration in `db/migrations` against the Neon database.
6. Create the first owner account using the one-time bootstrap procedure documented below.
7. Start the app with `npm run dev`.

## Environment variables
- `DATABASE_URL`: Neon PostgreSQL pooled connection string. Keep it server-side; never prefix it with `NEXT_PUBLIC_`.
- `BETTER_AUTH_SECRET`: private signing/encryption secret. Generate a unique value for each environment.
- `BETTER_AUTH_URL`: canonical application origin, such as `http://localhost:3000` during local development.

Never commit database URLs, passwords, or authentication secrets.

## First owner setup
1. Temporarily enable account creation through a trusted setup process, or use the Better Auth server API from a one-time local script to create the first user.
2. After that user exists, connect to Neon using its SQL editor and run:
   `update "user" set role = 'owner', "isActive" = true where email = 'OWNER_EMAIL';`
3. Remove/disable public account creation before deploying for normal use. The application must not expose an open registration flow.
4. Create all later staff accounts through an owner-only, audited user-management workflow (to be implemented).

## Database and authorization
- Neon provides managed PostgreSQL; Better Auth owns authentication/session tables.
- Business data is accessed only through server-side application code using the private database connection.
- Do not expose the Neon connection string to the browser.
- Every server action/API route must enforce role and active-account checks. PostgreSQL RLS is not supplied automatically by Neon; authorization is enforced in the application and must be tested at every server boundary.
- Use database constraints and transactions for financial integrity. Use separate least-privilege database credentials for production application access and migrations where practical.

## Current implementation status
- Next.js/TypeScript/Tailwind project scaffold.
- Neon PostgreSQL connection pool and Better Auth server/client integration.
- Email/password sign-in screen and session-aware Next.js proxy.
- Initial PostgreSQL migration for Better Auth, roles, business settings and audit-log foundation.
- Initial responsive dashboard shell and web app manifest.

Not yet implemented or verified: owner/staff administration, password recovery, business modules, financial transaction functions, automated tests, real database-backed dashboard figures, service worker/offline sync, production deployment and backup recovery testing.

## Financial integrity principles
- Store money as PostgreSQL `numeric`, never floating-point.
- Preserve selling-price and unit-cost snapshots on finalized sale items.
- Store payments independently from invoices.
- Use atomic database transactions and idempotency keys for financial writes.
- Correct finalized transactions through auditable reversals, not silent edits.
