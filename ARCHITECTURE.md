# Architecture and Repository Guide

## Architectural style
Use a modular monolith in one npm-workspaces monorepo. Keep public web, admin, and API as separate applications. Share reusable types, validation, constants, and utilities through packages. Do not split into microservices.

## Applications

### `apps/web`
Next.js + TypeScript public website. Responsibilities:
- render published articles and public pages;
- category/tag/author/search/latest/popular routes;
- SEO metadata, sitemap, robots, structured data;
- render configured homepage/page sections;
- render affiliate links through the controlled API redirect;
- responsive and accessible UI.

### `apps/admin`
Next.js + TypeScript private dashboard. Responsibilities:
- authentication-aware admin shell;
- dashboard and management screens;
- forms, tables, filters, pagination, validation and feedback states;
- article editing and preview;
- media, affiliate, design, page, SEO, user and analytics management.

### `apps/api`
Express 5 + TypeScript REST API. Responsibilities:
- request validation and authentication;
- backend authorization;
- business logic and database access;
- upload processing/integration;
- analytics and affiliate click recording;
- centralized errors and consistent response contracts.

## Shared packages
- `packages/types`: shared TypeScript types.
- `packages/validation`: reusable Zod schemas.
- `packages/constants`: enums, permission keys, shared constants.
- `packages/utils`: pure reusable helpers.

Do not duplicate types or validation between apps if a suitable shared package already exists. Avoid circular dependencies.

## API module pattern

```text
apps/api/src/modules/<module>/
  <module>.routes.ts
  <module>.controller.ts
  <module>.service.ts
  <module>.repository.ts
  <module>.validation.ts
  types/                 # when needed
  tests/                 # when needed
```

Use the established pattern in existing `auth`, `users`, `roles`, and `permissions` modules. Keep HTTP concerns in controllers, business rules in services, and Prisma queries in repositories.

## Request flow

```text
HTTP request
  -> Express middleware (security, CORS, JSON, CSRF where applicable)
  -> route
  -> authentication
  -> permission middleware
  -> Zod validation
  -> controller
  -> service
  -> repository
  -> Prisma
  -> PostgreSQL
  -> standardized response / centralized error middleware
```

Do not rely on frontend hiding controls as authorization. Every protected operation must be enforced by the API.

## Database and content flow
- PostgreSQL is the persistent source of truth.
- Prisma models and migrations define the relational schema.
- Tiptap JSONB is the canonical article editor document.
- Sanitized HTML can be generated for public rendering; never trust unsanitized HTML.
- Design settings and page-section configurations are validated, stored, and rendered through supported components.
- Media metadata is stored in PostgreSQL; image binaries are stored in the configured media provider.
- Affiliate destinations are stored and validated server-side. Redirect endpoints must not accept arbitrary destination URLs from requests.

## Current repository conventions (verify before changing)
- npm workspaces at root.
- TypeScript ESM.
- API uses NodeNext module resolution and `.js` extensions in relative imports.
- Prisma 7 configuration is in root `prisma.config.ts`.
- API uses centralized `AppError`, validation middleware, auth middleware, authorization middleware, CSRF middleware, and error middleware.
- Environment variables are loaded from root `.env`; never commit it.

## Current API route prefix
`/api/v1`

Existing known registrations:
- `/api/v1/auth`
- `/api/v1/users`
- `/api/v1/roles`
- `/api/v1/permissions`

Inspect `apps/api/src/server.ts` to confirm current route registration before adding routes.

## Important integration rules
1. Do not instantiate another Prisma client if the shared `apps/api/src/config/database.ts` client is already the convention.
2. Use existing session and authorization helpers.
3. Follow existing response shape and error conventions.
4. Use transactions when multiple related database writes must succeed or fail together.
5. Add indexes based on actual query patterns; avoid speculative indexes.
6. Never log passwords, raw session tokens, cookies, or secrets.
7. Never run destructive migrations or database resets without explicit approval.
