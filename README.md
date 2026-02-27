# Riser Fitness — Internal Ticketing System

Internal ticketing for maintenance, HR, and marketing requests across studio locations, with role-based visibility and progress tracking.

## Stack

- **Next.js 16** (App Router) + **TypeScript**
- **PostgreSQL** + **Prisma**
- **Auth.js (NextAuth v5)** — credentials (email/password), JWT session, role in session
- **Tailwind CSS v4** + **shadcn/ui** (canary)
- **Zod** for validation

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full architecture and rationale.

## Prerequisites

- Node.js 20+
- PostgreSQL (local, Neon, Supabase, or [Prisma Postgres](https://www.prisma.io/docs/orm/overview/databases/prisma-postgres) via `npx prisma dev`)

## Setup

1. **Clone and install**

   ```bash
   cd ticketing-system
   npm install
   ```

2. **Environment**

   Copy `.env.example` to `.env` and set:

   - `AUTH_SECRET` — run `npx auth secret` to generate. Required for auth.
   - `DATABASE_URL` — your PostgreSQL connection string. Required for run and build (Prisma 7 uses a driver adapter at runtime).

3. **Database**

   ```bash
   npm run db:migrate   # create tables
   npm run db:seed      # create admin, staff, requester + 2 locations
   ```

4. **Run**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). You’ll be redirected to `/login`.

## Seed logins

| Role      | Email                   | Password   |
|----------|--------------------------|------------|
| Admin    | admin@clubpilates.com   | admin123   |
| Staff    | staff@clubpilates.com   | staff123   |
| Requester| manager@clubpilates.com | manager123 |

## What’s included

- **Auth**: Login (credentials), sign out, role in session (REQUESTER | STAFF | ADMIN).
- **Dashboard**: Role-based ticket list (requester sees own; staff sees assigned; admin sees all).
- **New ticket**: Form with type, title, description, priority, optional location.
- **Ticket detail**: View, status update (staff/admin/assignee), comments.
- **API**: `POST /api/tickets`, `PATCH /api/tickets/[id]`, `POST /api/tickets/[id]/comments`.

## Scripts

| Script        | Command              | Description                |
|---------------|----------------------|----------------------------|
| dev           | `npm run dev`        | Next.js dev server         |
| build         | `npm run build`      | Prisma generate + Next build |
| db:generate   | `npm run db:generate`| Generate Prisma client     |
| db:migrate    | `npm run db:migrate` | Run migrations             |
| db:seed       | `npm run db:seed`    | Seed users and locations   |
| db:studio     | `npm run db:studio`  | Open Prisma Studio         |

## Next steps

- [ ] Assignee dropdown on ticket (staff list) and `PATCH` to set assignee.
- [ ] Public status link: add `publicToken` to ticket, page `/ticket/[token]` (read-only).
- [ ] Email notifications on create/comment/status change (e.g. Resend).
- [ ] Admin: locations CRUD, user list and role edit.
- [ ] Filters on dashboard (by type, location, status).
