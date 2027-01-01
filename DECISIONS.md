# Decisions

## Stack

- **Next.js 16 + TypeScript + Tailwind**: chosen for a React full-stack app with
  server actions, route handlers, and straightforward Vercel deployment.
- **Supabase Postgres + Auth**: chosen for managed relational storage, email/password
  auth, and native Row-Level Security. The browser only receives the anon/publishable
  key; the service-role/secret key is used only by the local seed script.
- **Zod + React Hook Form**: shared schema validates the public form on the client,
  and the same schema is re-applied inside the server action.

## Data and access control

- The status flow is deliberately strict: `new → contacted → matched → closed`.
  Skipping statuses is not allowed, and `closed` is terminal.
- Transition rules are enforced in three places that matter: the shared TypeScript
  workflow helpers used by UI/actions, the Server Actions, and PostgreSQL triggers.
  The database trigger is the final guard against direct API writes.
- Provider assignment is allowed until a request is closed. Assigning, reassigning,
  or unassigning updates `service_requests.assigned_provider_id`; a security-definer
  trigger closes the previous active `provider_assignments` row, opens the new one,
  and writes an `audit_events` row.
- `audit_events` and `provider_assignments` have no direct insert/update policies.
  Only triggers can write them, which keeps the audit trail harder to forge.
- Anonymous users have column-level insert privileges only for customer fields,
  `reference_code`, and `otp_hash`. They cannot set `status`,
  `assigned_provider_id`, or timestamps.
- Customers receive a 6-character hex `reference_code` as their request ID and
  a one-time 4-digit completion OTP shown only on the confirmation screen. The
  OTP is stored as a SHA-256 hash of `otp:reference_code`; staff verify the raw
  code through the `verify_request_otp` security-definer RPC, which writes an
  `otp_verified` audit event. Closing a request requires a verified OTP, enforced
  by both the server action and the database trigger.

## Public form protection

- Client-side validation uses Zod through React Hook Form.
- Server-side validation re-checks the same schema inside a Server Action.
- A honeypot field silently accepts bot-looking submissions without saving them.
- A database-backed fixed-window rate limit uses a SHA-256 hash of IP + phone
  (5 per hour). It is intentionally simple; it is not a substitute for CAPTCHA.

## Scope

All planned stretch goals are included:

- Status dashboard counts on `/console`
- Rate limit / simple bot guard on `/request`
- Duplicate-request warning via `find_open_duplicate` RPC (same phone +
  service type, open request within 7 days); warns but still saves
- Provider suggestion ranking by service-area and language match
- CSV export of the filtered request list at `/console/export`
- Calendar view of requests by preferred date at `/console/calendar`

Nothing from the core brief was skipped.

## Additional features and trade-offs

- **Booking-ticket confirmation**: the success state is a ticket-style receipt
  (reference code, service details, OTP, barcode) rather than a plain message,
  so the customer has a single screen to screenshot or print. Confetti/barcode
  are deterministic (seeded PRNG) to satisfy the React Compiler lint rule
  against `Math.random()` during render.
- **Printable receipt**: printing uses the browser print dialog ("Save as PDF")
  plus print CSS that isolates `#booking-ticket`, avoiding a PDF dependency.
- **Light/dark theme**: implemented by remapping the Tailwind zinc/status CSS
  variables under a `.dark` class, so every existing component themes without
  markup changes. Choice persists in `localStorage`; default follows the OS.
- **Far-future date warning**: preferred dates more than one year out trigger a
  confirmation dialog. This is a UX guard only — the schema intentionally does
  not reject far-future dates.
- **Debounced filters**: console filters write to the URL via `router.replace`
  after a 400 ms debounce, keeping filter state shareable and server-rendered
  rather than adding client-side data fetching.

## AI tool usage

This project was built with Devin, an AI coding assistant, for scaffolding,
implementation, and review. The assistant used the installed Next.js 16 bundled
documentation to avoid deprecated APIs.

Some UI components were adapted from [21st.dev](https://21st.dev) — notably the
curtain theme toggle and the animated booking-ticket confirmation. They were
integrated into the app's design system and modified to fit (tokens, palette,
and behavior adjusted) rather than copied verbatim.


## Deployment status

Target deployment is Vercel. The Supabase project is provisioned and both
migrations plus seed data have been applied. Remaining step: push the repo,
import it in Vercel, and set `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` as environment variables. Local run steps are
in `README.md`.
