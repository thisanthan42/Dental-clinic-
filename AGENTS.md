# AGENTS.md — Dental Clinic Patient Feedback Platform

Guidance for coding agents working in this repository.

## Architecture & Directory Layout

- `/client`: Vite + React + TypeScript + Tailwind CSS v4 + Lucide React.
  - Visual tokens live in `client/src/index.css` under `@theme` (`--color-clinical-sky: #0EA5E9`, `--color-clinical-teal: #0D9488`, `--color-surface`, `--color-surface-subtle`, `--color-text-primary`, `--color-text-secondary`, `--radius-card`, `--shadow-card`).
  - Dev server (`vite.config.ts`) proxies `/api/*` to `http://localhost:4000`.
- `/server`: ESM (`"type": "module"`) Node.js + Express 5 + TypeScript + Prisma v7.
  - Prisma v7 configuration is split between `server/prisma.config.ts` (uses `DIRECT_URL` for CLI migrations and `tsx prisma/seed.ts` for seeding) and `server/src/lib/prisma.ts` (uses `DATABASE_URL` with `PrismaNeon` adapter for runtime pooled queries).
  - Prisma Client is generated to `server/src/generated/prisma/` (gitignored; run `npx prisma generate` before typechecking/building if missing).
  - Note: With `"module": "NodeNext"`, relative TS imports inside `/server` must use `.js` extensions.

## Data Models (`server/prisma/schema.prisma`)

- `Question`: `id` (UUID), `prompt`, `type` (`RATING_5 | YES_NO | TEXT`, default `RATING_5`), `isRequired` (default `true`), `isActive` (default `true`), `order` (`Int`), `createdAt`, `updatedAt`.
- `Feedback`: `id` (UUID), `overallRating` (`Int`, 1–5), `comment` (optional), `patientName` (optional), `contactInfo` (optional), `needsAction` (`Boolean`, automatically `true` when `overallRating <= 3`), `isResolved` (`Boolean`, default `false`), `answers` (`Json` storing `[{ questionId, questionPrompt, answer }]`), `createdAt`.

## Authentication Conventions

- Manager auth routes live in `server/src/routes/auth.ts` mounted at `/api/auth`:
  - `POST /api/auth/login` — validates email/password with `zod`, verifies via `bcryptjs`, sets `httpOnly` cookie `manager_token`, returns `{ authenticated: true, email }`.
  - `POST /api/auth/logout` — clears `manager_token` cookie.
  - `GET /api/auth/me` — verifies `manager_token` cookie and returns `{ authenticated: true, email }` or `401`.
- Protect manager-only routes with `requireManagerAuth` from `server/src/middleware/requireManagerAuth.ts`, which populates `req.manager = { email }`.

## Verification Commands

- Server:
  - `cd server && npx prisma validate`
  - `cd server && npm run typecheck`
  - `cd server && npm run build`
- Client:
  - `cd client && npm run build`
  - `cd client && npm run lint`
