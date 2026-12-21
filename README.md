# Elisha Sweets Management System (ESMS)

A production-oriented business management platform for Elisha Sweets, Sri Lanka.

## Stack
- Next.js App Router, React and TypeScript
- Tailwind CSS v4
- Supabase Auth and PostgreSQL with Row Level Security
- Vercel deployment target

## Requirements
- Node.js 20.9 or newer
- npm
- A Supabase project

## Local development
1. Clone this repository.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add your Supabase project URL and anon/publishable key.
5. Apply SQL files in `supabase/migrations` to your Supabase project.
6. Enable Email/Password authentication in Supabase Auth.
7. Start the app with `npm run dev`.

## Environment variables
See `.env.example`. Never put a Supabase service-role key in browser code or commit secrets.

## First owner setup
1. Create the first account through Supabase Auth.
2. Find its user UUID in Supabase Authentication > Users.
3. In the Supabase SQL editor, assign the owner role:
   `update public.profiles set role = 'owner' where id = '<AUTH_USER_UUID>';`
4. New signups default to the sales_employee role. Role changes must be performed by a trusted administrator.

## Current implementation status
- Next.js/TypeScript/Tailwind project scaffold.
- Supabase browser and server client helpers.
- Email/password sign-in screen.
- Session refresh and active-profile check in the Next.js proxy.
- Initial PostgreSQL migration for profiles, roles, business settings and audit-log foundation, with RLS policies.
- Initial responsive dashboard shell and web app manifest.

Not yet implemented or verified: password recovery, admin user management UI, business modules, financial transaction RPCs, automated tests, real database-backed dashboard figures, service worker/offline sync, production deployment and backup recovery testing.

## Financial integrity principles
- Store money as PostgreSQL `numeric`, never floating-point.
- Preserve selling-price and unit-cost snapshots on finalized sale items.
- Store payments independently from invoices.
- Use atomic database transactions and idempotency keys for financial writes.
- Correct finalized transactions through auditable reversals, not silent edits.
