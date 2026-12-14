# רשימת קניות — Shopping List App

A shared shopping list app for two users. Both can edit the list in real time, mark items as "in cart" or "not available", and complete a purchase to save it to history.

## Tech stack

- **Next.js 16** (App Router, TypeScript strict mode)
- **Neon** (serverless Postgres) + **Drizzle ORM**
- **Tailwind CSS v4** + **shadcn/ui** (Base UI)
- **Vercel** deployment

## Environment variables

Create `.env.development.local` (local) or set these in Vercel:

```
DATA_SOURCE=db          # mock | db
DATABASE_URL=           # Neon pooled connection string (-pooler host)
SESSION_SECRET=         # ≥32 random chars — signs the session cookie
# BCRYPT_ROUNDS=10      # optional, defaults to 10
```

See `.env.example` for a template.

## Commands

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run lint         # ESLint
npm test             # Vitest unit tests

npm run db:generate  # Generate Drizzle migration from schema changes
npm run db:migrate   # Apply migrations (requires DATABASE_URL)
npm run db:seed      # Seed the 19 categories (idempotent)
```

## Local setup

```bash
git clone <repo>
cd <repo>
npm install
cp .env.example .env.development.local
# Fill in DATABASE_URL, SESSION_SECRET, DATA_SOURCE=db
npm run db:migrate
npm run db:seed
npm run dev
```

## Deploy to Vercel

1. Push the repo to GitHub.
2. Import the project in Vercel.
3. Connect the Neon integration (Storage → Neon) — this sets `DATABASE_URL` automatically.
4. Set `SESSION_SECRET`, `DATA_SOURCE=db` in Vercel → Settings → Environment Variables.
5. Apply the migrations on the production Neon branch (`db:migrate`) and seed (`db:seed`).
6. Run the household backfill if migrating from an older version: `npx tsx src/db/migrate-households.ts`.
7. Redeploy.

## Database schema

All tables live in the `shopping` Postgres schema (to coexist with other projects on the same Neon database). See `src/db/schema.ts` and `CLAUDE.md` for the full data model.
