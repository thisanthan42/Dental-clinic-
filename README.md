# Dental Clinic Patient Feedback Platform

Modern web application for collecting dental clinic patient feedback and empowering clinic managers to monitor satisfaction and follow up on low-rating experiences.

## Folder Structure

```text
/
├── client/                  # React + TypeScript + Vite + Tailwind CSS v4 frontend
│   ├── src/
│   │   ├── App.tsx          # Minimal Step 1 shell (UI pages built in later steps)
│   │   ├── index.css        # Clinical Tailwind theme tokens & card styles
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts       # Vite + Tailwind plugin + /api proxy to :4000
├── server/                  # Node.js + Express + TypeScript + Prisma backend
│   ├── prisma/
│   │   ├── schema.prisma    # Question and Feedback models (PostgreSQL)
│   │   └── seed.ts          # Idempotent seed for 5 default questions & 6 feedbacks
│   ├── src/
│   │   ├── config/env.ts    # Environment readers & validation
│   │   ├── generated/       # Generated Prisma Client (gitignored)
│   │   ├── lib/
│   │   │   ├── auth.ts      # JWT signing/verification, bcryptjs & cookie helpers
│   │   │   └── prisma.ts    # Neon pooled PrismaClient singleton (@prisma/adapter-neon)
│   │   ├── middleware/
│   │   │   └── requireManagerAuth.ts
│   │   ├── routes/
│   │   │   └── auth.ts      # /api/auth/login, /api/auth/logout, /api/auth/me
│   │   ├── app.ts           # Express app factory
│   │   └── index.ts         # Server entrypoint
│   ├── .env.example
│   ├── package.json
│   ├── prisma.config.ts     # Prisma v7 CLI config using DIRECT_URL
│   └── tsconfig.json
├── AGENTS.md
└── README.md
```

## Tech Stack

- **Frontend (`/client`)**: React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React icons.
- **Backend (`/server`)**: Node.js, Express 5, TypeScript, Prisma ORM v7 (`@prisma/client` + `@prisma/adapter-neon` + `@neondatabase/serverless`), Neon PostgreSQL, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `zod`, `cors`, `dotenv`.

## Neon PostgreSQL & Environment Setup

1. Copy `/server/.env.example` to `/server/.env`:
   ```bash
   cp server/.env.example server/.env
   ```
2. Configure both Neon PostgreSQL connection strings in `/server/.env`:
   - `DATABASE_URL`: **Pooled** Neon connection string (contains `-pooler` in the hostname and `sslmode=require`), used by `PrismaNeon` at runtime.
   - `DIRECT_URL`: **Direct (unpooled)** Neon connection string (no `-pooler`, includes `sslmode=require`), used by Prisma CLI (`prisma.config.ts`) for migrations.
3. Configure manager auth variables in `/server/.env`:
   - `MANAGER_EMAIL` (example: `admin@dentalclinic.com`)
   - `MANAGER_PASSWORD` (plaintext like `ClinicAdmin@123` or a bcrypt hash)
   - `JWT_SECRET` (strong random secret, 32+ characters)

## Commands

### Backend (`/server`)
```bash
cd server
npm install
npx prisma validate       # Validate Prisma schema
npx prisma generate       # Generate Prisma Client into src/generated/prisma
npx prisma migrate dev    # Apply migrations to Neon using DIRECT_URL
npm run prisma:seed       # Seed 5 default questions & 6 sample feedback rows
npm run typecheck         # Run TypeScript check
npm run build             # Generate Prisma Client & compile TypeScript to dist/
npm run dev               # Start Express API in watch mode (port 4000)
```

### Frontend (`/client`)
```bash
cd client
npm install
npm run build             # Run tsc -b and Vite production build
npm run lint              # Run oxlint
npm run dev               # Start Vite dev server (port 5173, proxies /api -> :4000)
```
