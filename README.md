# Mondovia Request Intake & Ops Console

A full-stack service-request intake app with a public submission form and a
protected staff operations console.

## Stack

- Next.js 16 App Router, React 19, strict TypeScript
- Tailwind CSS
- Supabase PostgreSQL, Auth, and Row-Level Security
- Zod + React Hook Form for shared/client/server validation
- Vitest for workflow and schema tests

## Walkthrough recording

[Watch the walkthrough on Loom](https://www.loom.com/share/0897bd8835e44f81afe6ba6cd14b1b8b)
— covers the public form, saved request, staff login, console, provider
assignment, status changes, OTP-verified close, and the audit timeline.

## Routes

- `/` — landing page
- `/request` — public request form (no login)
- `/login` — staff email/password sign in
- `/console` — staff request list, status dashboard, search/filter/pagination, CSV export
- `/console/calendar` — month view of requests by preferred date
- `/console/requests/[id]` — request detail, provider assignment with suggestions, OTP verification, status update, audit timeline

## Status workflow

Requests move forward only:

`new → contacted → matched → closed`

`closed` is terminal: it cannot be reopened or assigned. Provider assignment is
allowed while a request is `new`, `contacted`, or `matched`. Closing a request
requires the customer's 4-digit completion OTP to be verified first — both in
the Server Action and enforced again by a database trigger.

Each request gets a short 6-character hexadecimal `reference_code` shown to the
customer as their request ID, plus a one-time 4-digit completion OTP shown once
on the confirmation screen. Only a SHA-256 hash of `otp:reference_code` is
stored; staff verify the raw OTP through a security-definer RPC that records an
`otp_verified` audit event.

## Architecture

The app is a single Next.js App Router codebase. Public flows (`/`, `/request`)
are static pages; `/console*` routes are server-rendered behind auth. All
writes go through Server Actions (`src/app/request/actions.ts`,
`src/app/console/actions.ts`) which re-validate input with the shared Zod
schema, verify the staff session, and delegate persistence to Supabase. Reads
use the anon key under RLS; security-definer RPCs and triggers handle OTP
verification, rate limiting, duplicate detection, and audit writes. There is
no client-side data fetching — filters are URL params rendered on the server.

## Database model

Migrations (run in order):

- `supabase/migrations/20261230000000_init.sql`
- `supabase/migrations/20261231000000_reference_code_and_otp.sql`
- `supabase/migrations/20261231000001_fix_verify_otp_search_path.sql`
- `supabase/migrations/20261231000002_stretch_features.sql`

- `staff_profiles` — maps Supabase Auth users to staff/admin access
- `providers` — seeded service providers
- `service_requests` — customer requests, status/provider, reference code, OTP hash/verification
- `provider_assignments` — assignment history with one active assignment per request
- `audit_events` — status, assignment, and OTP-verification audit trail
- `request_rate_limits` — hashed keys used by the public-form rate limit RPC

## Access control and RLS

Row-Level Security is enabled on every application table.

- Anonymous visitors can only insert into `service_requests`, and only the
  customer-facing columns plus `reference_code` and `otp_hash`. `status`
  defaults to `new`, and `assigned_provider_id` cannot be supplied by
  anonymous clients.
- Authenticated users can read console tables only when `public.is_staff()`
  confirms an active `staff_profiles` row for `auth.uid()`.
- Staff can update only `status`, `assigned_provider_id`, and `updated_at` on
  `service_requests`.
- `provider_assignments` and `audit_events` have no direct write policies.
  Security-definer triggers write them whenever a staff user changes status or
  provider assignment, so audit entries cannot be forged through the API.
- Status transition and closed-request assignment rules are also enforced by
  database triggers, not only by application code.
- The app never uses the Supabase service-role key. That key is only for the
  local seed script and must never be exposed to the browser or Vercel runtime.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a Supabase project and run the SQL migrations in `supabase/migrations/`
   **in filename order** using the Supabase SQL editor, or link the Supabase CLI
   and run `supabase db push`.

3. Copy `.env.example` to `.env.local` and fill in:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

4. Optional: seed providers, sample requests, and a staff login by adding these
   to `.env.local` and running the seed script:

   ```bash
   SUPABASE_SERVICE_ROLE_KEY=...
   STAFF_EMAIL=staff@example.com
   STAFF_PASSWORD=change-me
   STAFF_NAME=Operations Staff
   npm run db:seed
   ```

   New Supabase secret keys can be used via `SUPABASE_SECRET_KEY` instead of
   `SUPABASE_SERVICE_ROLE_KEY`.

5. Run the app:

   ```bash
   npm run dev
   ```

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Deployment

The app is configured for Vercel:

1. Push the repository to GitHub/GitLab/Bitbucket.
2. Import the project in Vercel.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as
   environment variables. Do **not** add the service-role/secret key to Vercel;
   it is only needed locally for seeding.
4. Run the database migration and seed script before using the deployed app.
5. Deploy.

For multi-instance production deployments, you may also set
`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` to a stable base64 key so Server Action
references remain consistent across instances.

## Bot protection and rate limiting

The public form includes a honeypot field. Submissions are also rate-limited by
a database-backed RPC using a SHA-256 hash of client IP + phone number
(currently 5 submissions per hour per key). This is a lightweight guard, not a
full CAPTCHA replacement.

## Stretch features

- **Status dashboard** — live counts per status on `/console`, each linking to a
  filtered list.
- **Rate limit / bot guard** — honeypot field plus a database-backed fixed-window
  rate limit (5 submissions/hour per hashed IP+phone key).
- **Duplicate-request warning** — `find_open_duplicate` RPC flags submissions
  matching an open request with the same phone and service type within 7 days;
  the confirmation screen shows a notice (the request is still saved).
- **Provider suggestion ranking** — providers are scored by service-area and
  language match and sorted in the assignment dropdown with a "suggested" label.
- **CSV export** — `/console/export` downloads the currently filtered request
  list (respects search/status/service/city/date filters, max 1000 rows).
- **Calendar view** — `/console/calendar` shows request counts by preferred date;
  selecting a day filters `/console` to that date.

## Additional features beyond the brief

- **Booking-ticket confirmation** — after submitting, `/request` shows an
  animated ticket-style receipt with the reference code, service details, and
  the completion OTP (the OTP is only displayed this once).
- **Printable / PDF receipt** — the confirmation screen has a "Print receipt
  (PDF)" button that uses the browser print dialog (save as PDF) with print CSS
  that isolates the ticket.
- **Light/dark theme toggle** — a curtain-animation toggle fixed on every page;
  the choice persists in `localStorage` and defaults to the OS preference.
- **Far-future date warning** — if the preferred date is more than one year
  away, a confirmation dialog asks the user to confirm before submitting.
- **Debounced console filters** — search and filter inputs on `/console`
  auto-apply after a 400 ms debounce via `router.replace`, with a reset button.
- **URL-driven filters** — console filters are shareable via query params
  (`q`, `status`, `service`, `city`, `date`, `provider`, `otp`); the calendar
  and CSV export use the same parameters.

## Known limitations

- The rate limiter is a simple fixed-window counter; concurrent requests can
  slightly exceed the limit, and distributed IPs can bypass IP-based limits.
- There is no CAPTCHA or email verification for the public form.
- Status dashboard counts are computed in application code rather than a
  dedicated aggregate query.
- Audit timeline shows a truncated staff user ID rather than staff display
  names.
- The far-future date check (> 1 year) is a client-side confirmation only; the
  schema does not restrict how far ahead a preferred date can be.
