# TutorLink

## Overview

TutorLink is a local tutoring marketplace where private tutors and home coaches register their profiles, subjects, locations, lesson types (one-to-one, home, online), and weekly availability, and where students or parents can search by location/subject, browse profiles, and leave reviews. Built as a pnpm monorepo.

## Stack

- **Monorepo**: pnpm workspaces, TypeScript 5.9
- **Frontend**: React + Vite + TanStack Query + wouter + shadcn/ui + Tailwind v4 + Framer Motion (artifact: `tutorlink`)
- **Backend**: Express 5 (artifact: `api-server`), Drizzle ORM, PostgreSQL
- **API contract**: OpenAPI 3.1 in `lib/api-spec/openapi.yaml`, codegen via Orval into `lib/api-client-react` (React Query hooks) and `lib/api-zod` (Zod schemas)

## Domain

- **Tutors** — name, contact, headline, bio, city/area, hourly rate, photo, experience, qualifications, supported lesson types
- **Tutor subjects** — many-to-one (subject + level)
- **Tutor availability** — many-to-one (day, start time, end time)
- **Reviews** — written by students or parents (1–5 stars, comment)

## Pages (`/`)

- `/` Home — hero search, platform stats, featured tutors, recent reviews
- `/tutors` Browse — filters (city, subject, lesson type, max rate), sort, URL-synced
- `/tutors/:id` Profile — bio, subjects, availability table, reviews + new review form
- `/register` Tutor registration — multi-step form

## Key Commands

- `pnpm run typecheck` — typecheck everything
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks/Zod from OpenAPI
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed` — reseed demo tutors and reviews

See the `pnpm-workspace` skill for monorepo conventions.
