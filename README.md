# Elisha Sweets Management System (ESMS)

Production-oriented business management platform for Elisha Sweets, Sri Lanka.

## Stack
- Next.js App Router, React, TypeScript
- Tailwind CSS v4
- Supabase Auth and PostgreSQL with Row Level Security
- Vercel deployment

## Requirements
- Node.js 20.9 or newer
- npm
- Supabase project

## Local development
1. Clone the repository.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add the Supabase project URL and anon/publishable key.
5. Apply SQL files in `supabase/migrations` to the Supabase project.
6. Start the app with `npm run dev`.

## Environment variables
See `.env.example`. Never put a Supabase service-role key in browser code or commit secrets.

## Current status
Phase 1 foundation scaffold. The UI shell and initial database security migration are being established. Authentication workflows, database-backed business modules, financial transaction RPCs, automated tests and production deployment must be implemented and verified before operational use.

## Financial integrity
All monetary values must use PostgreSQL `numeric` and validated decimal arithmetic. Finalized sales must preserve price and cost snapshots. Corrections should use audited reversals rather than silent edits.
