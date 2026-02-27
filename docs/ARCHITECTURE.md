# Riser Fitness Ticketing System — Architecture & Stack

## Stack Summary

| Layer        | Choice              | Rationale |
|-------------|---------------------|-----------|
| **Framework** | Next.js 14+ (App Router) | Single codebase, SSR + API, great DX, industry standard for internal tools. |
| **Language**  | TypeScript          | Type safety, fewer runtime bugs, better refactors. |
| **Database**  | PostgreSQL          | Relational fit (tickets, users, locations, comments); standard for apps like this. |
| **ORM**       | Prisma              | Type-safe schema, migrations, excellent DX and introspection. |
| **Auth**      | NextAuth.js (Auth.js) | Mature, flexible (credentials + OAuth), session-based, no vendor lock-in. |
| **UI**        | Tailwind CSS + shadcn/ui | Fast, consistent UI; shadcn = copy-paste components (Radix), full control. |
| **Validation**| Zod                 | Shared validation for API and forms; type inference. |
| **Data fetching** | Server Components + Server Actions | Minimize client JS; use TanStack Query only where needed (lists, filters). |

## Why This Stack

- **Monolith first**: One Next.js app + one Postgres DB. No microservices until there's a clear need (scale, team boundaries).
- **Next.js App Router**: Server Components reduce client bundle and simplify data loading; Route Handlers and Server Actions replace a separate API service for v1.
- **Prisma + Postgres**: Clear schema, migrations, and one source of truth for types.
- **NextAuth.js**: Handles sessions, roles (via callbacks), and protects routes; easy to add Google/GitHub later for internal SSO.
- **shadcn/ui**: Accessible, customizable components without a heavy dependency tree; fits internal dashboards and forms.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Next.js App                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │   App Router │  │ Route        │  │ Server Actions /     │  │
│  │   (pages)    │  │ Handlers     │  │ Server Components    │  │
│  └──────┬───────┘  └──────┬───────┘  └───────────┬────────────┘  │
│         │                 │                      │               │
│         └─────────────────┴──────────────────────┘               │
│                              │                                    │
│                    ┌─────────▼─────────┐                         │
│                    │  Services / Lib   │  (business logic, auth) │
│                    └─────────┬─────────┘                         │
│                              │                                    │
│                    ┌─────────▼─────────┐                         │
│                    │      Prisma       │                         │
│                    └─────────┬─────────┘                         │
└──────────────────────────────┼──────────────────────────────────┘
                               │
                    ┌──────────▼──────────┐
                    │    PostgreSQL       │  (Neon / Supabase / local)
                    └────────────────────┘
```

## Directory Structure

```
ticketing-system/
├── src/
│   ├── app/
│   │   ├── (auth)/           # Login, etc.
│   │   ├── (dashboard)/      # Protected app layout + routes
│   │   │   ├── tickets/
│   │   │   ├── admin/
│   │   │   └── ...
│   │   ├── api/              # Route Handlers
│   │   ├── layout.tsx
│   │   └── page.tsx          # Landing or redirect
│   ├── components/
│   │   ├── ui/               # shadcn components
│   │   ├── tickets/
│   │   └── layout/
│   ├── lib/
│   │   ├── db.ts             # Prisma client singleton
│   │   ├── auth.ts           # NextAuth config (at src/auth.ts)
│   │   └── validations/      # Zod schemas
│   └── types/                # Shared types (or infer from Prisma)
├── prisma/
│   └── schema.prisma
├── docs/
│   └── ARCHITECTURE.md
└── ...
```

## Data Model (Core)

- **User**: Id, email, name, passwordHash, role (REQUESTER | STAFF | ADMIN), optional locationId.
- **Location**: Id, name, slug (studio identifier).
- **Ticket**: Id, type (MAINTENANCE | HR_* | MARKETING), title, description, status, priority, locationId, requesterId, assigneeId, publicToken (optional), createdAt, updatedAt, resolvedAt.
- **Comment**: Id, ticketId, authorId, body, createdAt.

Roles drive visibility: Requester sees own tickets; Staff sees assigned; Admin sees all.

## Security & Auth

- Dashboard routes protected by auth middleware; role checked in layout or server components.
- API routes validate session and role before mutations.
- Passwords hashed with bcrypt (credentials provider).
- Public status link (future): unguessable token, read-only.

## Deployment

- **App**: Vercel (recommended for Next.js) or Railway / Fly.io.
- **DB**: Neon, Supabase, or Vercel Postgres; use connection pooling for serverless.

## Future Considerations

- Email notifications on ticket create/comment/status change.
- Approval workflows for HR tickets.
- SLA timers and reporting.
- Audit log for sensitive changes.
