# TutorLink

## Overview

TutorLink is a local tutoring marketplace where private tutors and home coaches register their profiles, subjects, locations, lesson types (one-to-one, home, online), and weekly availability, and where students or parents can search by location/subject, browse profiles, and leave reviews. Built as a pnpm monorepo for the Indian market (INR currency).

## Stack

- **Monorepo**: pnpm workspaces, TypeScript 5.9
- **Frontend**: React + Vite + TanStack Query + wouter + shadcn/ui + Tailwind v4 + Framer Motion (artifact: `tutorlink`)
- **Backend**: Express 5 (artifact: `api-server`), Drizzle ORM, PostgreSQL
- **API contract**: OpenAPI 3.1 in `lib/api-spec/openapi.yaml`, codegen via Orval into `lib/api-client-react` (React Query hooks + TS types) and `lib/api-zod` (Zod schemas)

## Trust & Safety (Phase 1 — done)

Goal: prevent fake reviews and Sulekha-style noise without breaking the funnel.

- **Phone-OTP auth** (`/auth/request-otp`, `/auth/verify-otp`). 6-digit codes hashed (SHA-256) in `otp_codes` table, 10-minute TTL, 5/15min rate limit per phone+IP. **Dev mode** returns the code in the API response and the auth modal auto-fills it — production must integrate an SMS provider (the spot is clearly marked in `lib/otp.ts`).
- **Sessions**: httpOnly cookie `tlsid` (sameSite=lax, 30-day, `secure` in prod), backed by `sessions` table. App trusts proxy and reads client IP from forwarded headers.
- **Booking gate**: posting a review requires (1) signed-in user, (2) a `tutor_contacts` row for that tutor (created by clicking "Contact Tutor"), (3) ≥ `REVIEW_COOLDOWN_DAYS` (5) elapsed since first contact, (4) one review per (user, tutor). Tutors cannot review their own profile (`ownerUserId` check).
- **Trust tiers** (in order): `anonymous` < `phone` < `booking` < `id` < `school`. Server tags every review with the author's tier at write time.
- **Verified-only public averages**: `lib/trust.ts → verifiedApprovedPredicate()` is reused by `tutors.ts`, `meta.ts` (stats, featured-tutors, recent-reviews) so the public star average + count only reflect `booking|id|school`-tier approved reviews. The full review list (including `phone`/`anonymous` tier) still renders, badged accordingly.
- **Anomaly detection** (`reviews.ts → detectAnomaly`): 3+ reviews from same user in 1h, OR 2+ reviews from same IP on same tutor in 1h → status set to `flagged` (hidden until a moderator approves).
- **Tutor right-of-reply**: only the user where `tutors.ownerUserId = req.user.id` can `POST /reviews/:id/reply`. One reply per review.
- **Admin moderation**: `/admin/reviews?status=flagged|pending|all` and `/admin/reviews/:id/decide` are gated by `requireAdmin` middleware (role='admin' on `users`). Admin UI lives at `/admin`.

### Phase 2 (planned, not yet implemented)
DigiLocker / Aadhaar e-KYC for `id`-tier verification. Requires MeitY merchant credentials + a hosted callback URL. Schema already supports it (`users.idVerifiedAt`, `users.idVerificationProvider`, etc).

### Phase 3 (planned)
School-admin portal — schools log in and vouch for their teachers/students, granting `school` trust tier. `schools` table is already in the schema.

## Domain

- **Users** — phone, name, role (`student|parent|tutor|admin`), verification timestamps per channel
- **Tutors** — name, contact, headline, bio, city/area, hourly rate, photo, experience, qualifications, supported lesson types, optional `ownerUserId`
- **Tutor subjects / availability** — many-to-one
- **Reviews** — `userId` (nullable for legacy), `trustTier`, `status` (`approved|pending|flagged|rejected`), `ipAddress`/`userAgent`/`flaggedReason` for moderation forensics. Unique index on (userId, tutorId).
- **Tutor contacts** — (userId, tutorId) with timestamp; unique. Source-of-truth for the booking gate.
- **Review replies** — one reply per review, by tutor owner.
- **OTP codes / sessions / schools** — supporting tables.

## Pages

- `/` Home — hero search, platform stats, featured tutors, recent verified reviews
- `/tutors` Browse — filters (city, subject, lesson type, max rate), sort, URL-synced
- `/tutors/:id` Profile — bio, subjects, availability, reviews. Contact button records intent + opens cooldown. Review form is gated; submitted reviews show trust badges; tutor owner sees a "Reply" button.
- `/register` Tutor registration — multi-step form (no auth gate yet)
- `/admin` Moderation queue (admin only) — flagged/pending/all tabs, approve/reject

## Key Commands

- `pnpm run typecheck` — typecheck everything
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks + Zod from OpenAPI (always re-run after editing `lib/api-spec/openapi.yaml`)
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed` — reseed demo tutors and reviews

## Conventions

- Server: never `console.log` — use `req.log` in handlers, singleton `logger` elsewhere.
- Client: cookies travel automatically because the React app and API share an origin via the path-based proxy. No CORS credentials gymnastics needed in normal flows.
- Public star averages and review counts everywhere = verified-only (booking-tier+). The full review list is unfiltered (with badges) so users can self-judge.
- See the `pnpm-workspace` skill for monorepo conventions.
