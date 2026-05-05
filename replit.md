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

## Trust & Safety (Phase 2 — done)

Goal: tutor profiles are no longer self-serve. They are invite-only and admin-verified before going public.

- **Invite-only registration**: `tutor_invites` table; admin issues a single-use token via `POST /admin/invites` (UI: `/admin → Invites` tab). The freshly issued token + share-link is shown ONCE in a green panel (`data-testid="invite-just-issued"`). Tokens carry an `expiresAt`, optional `intendedFor` (email hint), and `redeemedAt` — set atomically inside the same transaction that inserts the tutor (`redeemInvite()` uses a `WHERE redeemed_at IS NULL` guard so concurrent POSTs cannot double-spend a token).
- **POST /api/tutors enforcement order** (after `requireAuth`): `lookupInvite()` → bad token → `403 INVITE_NOT_FOUND|INVITE_EXPIRED|INVITE_REVOKED|INVITE_ALREADY_REDEEMED`. Then ownership → caller already owns a tutor → `409 ALREADY_HAS_PROFILE`. Invite check is intentionally first so it does not leak account state to anyone probing tokens. **Owner is set from `req.user.id`, never from the body.** Anonymous POST → `401 UNAUTHENTICATED`.
- **Verification gate**: new tutors land in `verificationStatus = 'pending'` and are excluded from `GET /api/tutors` (public list) and from `GET /api/tutors/:id` for non-owners (404). Owner and admin can still load their unverified profile via `/api/tutors/:id` (`/me/tutor` is the convenience route the SPA uses).
- **Degree-cert upload**: `POST /api/tutors/:id/verifications` (owner-only, also admin) records the uploaded object path. Frontend uses `DegreeCertUploader` (Uppy DashboardModal + AwsS3 single-PUT) → `POST /api/storage/uploads/request-url` → `PUT` bytes → captures the resulting `objectPath` on file metadata. **Each `objectPath` can be claimed by at most one verification row** (partial unique index `tutor_verifications_object_path_uq`); the route both pre-checks and catches `23505` to return `409 OBJECT_PATH_ALREADY_CLAIMED` so a malicious tutor cannot claim somebody else's upload path. **Object storage download (`GET /api/storage/objects/*`) requires auth + ACL** — only the tutor (`ownerUserId === req.user.id`) or an admin can read; unknown paths 404 (no leak), authenticated non-owners 403 `FORBIDDEN`.
- **Admin moderation**: `/admin → Tutor verifications` tab shows the pending queue with subfilters (Pending / Approved / Rejected / All). Approving a `degree`-kind verification on a `pending` tutor auto-promotes the tutor to `verificationStatus = 'verified'`. Approve/reject endpoints: `POST /api/admin/tutor-verifications/:id/decide` body `{ decision, decisionNote? }`.
- **DigiLocker** is a stub for now: `POST /api/auth/digilocker/start` and `…/callback` return `503 { code: "DIGILOCKER_NOT_CONFIGURED" }`. The owner verification panel handles this gracefully and shows a toast. Wiring a real provider is a future step.
- **Migration**: existing seeded tutor 1 was backfilled to `verificationStatus = 'verified'` so it stays public.

### Phase 3 (planned)
School-admin portal — schools log in and vouch for their teachers/students, granting `school` trust tier. `schools` table is already in the schema. Real DigiLocker integration also lands here.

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
- `/register` Tutor registration — invite-token phase → sign-in phase → 3-step profile wizard with degree-cert upload → success/pending screen. URL `?token=...` auto-fills.
- `/admin` Admin console (admin only) — three tabs: Invites (issue/list/revoke), Tutor verifications (Pending/Approved/Rejected/All with approve/reject), Reviews (flagged/pending/all moderation, plus reply moderation).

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
