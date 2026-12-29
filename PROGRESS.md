# Project Progress and Handoff

Last handoff update: 2026-12-28

> This is a human-maintained handoff snapshot, not a live tracker. The coding agent must inspect the repository and update this file after each milestone. Do not infer completion from the existence of a file alone.

## Phase 0 — API Stabilization & Critical Security Fixes

### Batch 1 — RBAC & Permission Security (implemented)
Status: **implemented** (TypeScript check passed; API/runtime tests deferred)

Changes completed:
- [x] Fixed permission key mismatch in `apps/api/src/modules/permissions/permission.routes.ts` (`permission.assign` → `permission.manage` to match `prisma/seed.ts`).
- [x] Blocked both permission assignment and removal on `isSystem: true` roles in `apps/api/src/modules/permissions/permission.service.ts`.
- [x] Enforced `user.manage_roles` when creating users with roles and when modifying a user's roles in `apps/api/src/modules/users/user.controller.ts` and `user.service.ts` (unchanged `roleIds` payloads are allowed without re-checking).
- [x] Revoked all active sessions inside the same Prisma transaction when `updateUser` sets a user's status to any non-`ACTIVE` value (`apps/api/src/modules/users/user.repository.ts`).
- [x] Prevented self-status changes via `PATCH /api/v1/users/:id` (`user.service.ts`).
- [x] Protected the last active `super-admin` inside the Prisma transaction on both `updateUser` (status change or role removal) and `deleteUser` (`user.service.ts`, `user.repository.ts`).
- [x] Closed Super Admin privilege-escalation edge cases: added fail-closed `getRequesterRoleSlugs` in `user.controller.ts` (from DB-loaded `res.locals.user.roles`) and enforced in `user.service.ts` that only an existing `super-admin` can assign the `super-admin` role (`POST`/`PATCH /users`), modify any existing `super-admin` account (including `email`, `status`, `roles`, `name`), or deactivate/delete any existing `super-admin` (even when another active `super-admin` exists). Also moved role validation ahead of duplicate-email check in `createUser` to prevent email probing on forbidden `super-admin` assignments.

Files changed in Batch 1:
- `apps/api/src/modules/permissions/permission.routes.ts`
- `apps/api/src/modules/permissions/permission.service.ts`
- `apps/api/src/modules/users/user.controller.ts`
- `apps/api/src/modules/users/user.service.ts`
- `apps/api/src/modules/users/user.repository.ts`

Checks actually run:
- `npx.cmd tsc -p apps/api/tsconfig.json --noEmit` — **passed** (exit 0).
- Repository search across `apps/api/src` and `prisma` confirmed zero remaining `permission.assign` references.
- Full `git diff` reviewed (no unintended edits; pre-existing trailing space in `permission.controller.ts` left untouched).

Tests deferred (not run):
- Role permission assignment/removal with `permission.manage` and `403` on `isSystem` roles.
- User creation and role modification with and without `user.manage_roles`.
- Non-Super Admin rejection (`403`) when assigning `super-admin`, modifying an existing `super-admin` (name/email/status/roles), or deleting an existing `super-admin` (including when multiple active Super Admins exist).
- Self-status change rejection on `PATCH /api/v1/users/:id`.
- Session revocation on `PATCH /api/v1/users/:id` status change to `SUSPENDED` / `DEACTIVATED` / `PENDING`.
- Last active `super-admin` protection on `PATCH` and `DELETE /api/v1/users/:id`.

Remaining Phase 0 batches (before Article Management):
- None — Phase 0 Batches 1 and 2 are implemented (awaiting deferred runtime/API testing phase).

### Batch 2 — API Core Reliability & Validation (implemented)
Status: **implemented** (TypeScript check passed; API/runtime tests deferred)

Changes completed:
- [x] Created centralized `apps/api/src/config/env.ts` loading root `.env` once, validating `API_PORT`, `DATABASE_URL`, `TRUST_PROXY` (defaults to `false`; allows non-negative integer hop counts; rejects `true` and invalid values), and HTTP/HTTPS `allowedOrigins` (dev includes localhost `3000`/`3001`; production requires at least one valid `WEB_URL` or `ADMIN_URL` and omits localhost defaults).
- [x] Created secret-free `.env.example` documenting environment variables with placeholders only (existing `.env` untouched).
- [x] Updated `apps/api/src/server.ts` to import `env` first, apply `app.set("trust proxy", env.trustProxy)`, configure `BigInt` JSON serialization via Express `json replacer` (no global `BigInt.prototype` mutation), configure env-driven CORS with `credentials: true` (no wildcard, allows missing `Origin`, returns `callback(null, false)` for unknown origins), set `express.json({ limit: "2mb" })`, add JSON `404` catch-all before `errorMiddleware`, handle server startup errors, and implement idempotent `SIGINT`/`SIGTERM` graceful shutdown (`process.on` + `isShuttingDown` guard + 10s forced-exit timeout + `prisma.$disconnect()`).
- [x] Updated `apps/api/src/config/database.ts` and `apps/api/src/middlewares/csrf.middleware.ts` to reuse centralized `env` config and `env.allowedOrigins`.
- [x] Hardened `apps/api/src/middlewares/error.middleware.ts` to guard `res.headersSent`, map malformed JSON (`400`), oversized payload (`413`), Prisma `P2002` (`409`), `P2003` (`409`), `P2025` (`404`), and generic `P2023` (`400`), while logging `PrismaClientValidationError` and unexpected errors server-side only and returning `500` without leaking internals.
- [x] Extended `apps/api/src/middlewares/validate.middleware.ts` with `validateUuidParams(...)` (Zod v4 `z.uuid()`), `validateQuery(schema)` (storing validated data in `res.locals.query` for Express 5 compatibility), and strict `positiveQueryInt(defaultValue, max?)` rejecting empty strings, whitespace, decimals, negatives, zero, and invalid text.
- [x] Applied `validateUuidParams` to all dynamic UUID routes in `user.routes.ts`, `role.routes.ts`, and `permission.routes.ts`.
- [x] Wired strict pagination/query validation via `validateQuery` onto `GET /api/v1/permissions` (`permissionQuerySchema`) and `GET /api/v1/roles` (new `roleQuerySchema`), preserving existing defaults and pagination response keys.

Files created in Batch 2:
- `apps/api/src/config/env.ts`
- `.env.example`

Files modified in Batch 2:
- `apps/api/src/server.ts`
- `apps/api/src/config/database.ts`
- `apps/api/src/middlewares/csrf.middleware.ts`
- `apps/api/src/middlewares/error.middleware.ts`
- `apps/api/src/middlewares/validate.middleware.ts`
- `apps/api/src/modules/users/user.routes.ts`
- `apps/api/src/modules/roles/role.validation.ts`
- `apps/api/src/modules/roles/role.routes.ts`
- `apps/api/src/modules/roles/role.controller.ts`
- `apps/api/src/modules/permissions/permission.validation.ts`
- `apps/api/src/modules/permissions/permission.routes.ts`
- `apps/api/src/modules/permissions/permission.controller.ts`

Checks actually run:
- `npx.cmd tsc -p apps/api/tsconfig.json --noEmit` — **passed** (exit 0).
- Full `git status --short` and `git diff` reviewed (noted pre-existing git tracking issue: `node_modules/@blog-platform/api/src/server.ts` appears modified due to workspace symlink tracking in git history; not touched).

Tests deferred (not run):
- Startup validation for `TRUST_PROXY`, `API_PORT`, invalid/missing `WEB_URL`/`ADMIN_URL` in production, and missing `DATABASE_URL`.
- CORS allowed/disallowed/no-Origin behavior and CSRF origin enforcement.
- Prisma error mapping (`P2002`, `P2003`, `P2025`, `P2023`), malformed JSON (`400`), oversized body (`413`), and JSON `404`.
- `BigInt` JSON serialization once endpoints expose `BigInt` fields.
- UUID validation (`400`) on all `:id` / `:roleId` routes.
- Pagination validation edge cases (`""`, decimals, negatives, `0`, `>100`, non-numeric, repeated query arrays) on roles and permissions.
- Graceful shutdown on repeated `SIGINT`/`SIGTERM` signals.

## Batch 3 — Content Management APIs

### Batch 3C — Categories & Tags API (implemented)
Status: **implemented** (TypeScript check passed; API/runtime tests deferred)

Changes completed:
- [x] Created shared validation helper `apps/api/src/utils/content-validation.ts` (`slugSchema`, `slugify`, `httpUrlSchema`, `booleanQuerySchema`, `parentIdFilterSchema`).
- [x] Implemented `categories` module (`validation`, `repository`, `service`, `controller`, `routes`):
  - Public endpoints: `GET /api/v1/categories/public`, `GET /api/v1/categories/public/:slug` (active categories only, explicit public DTO, published-only article counts with `status = PUBLISHED` and `publishedAt <= now`).
  - Admin endpoints (`category.manage`): `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id`.
  - Auto-generates slugs when omitted, validates uniqueness (`409` + `P2002` backstop), enforces integer `position >= 0`, preserves unchanged fields on partial updates, prevents self-parent and circular hierarchies using PostgreSQL transaction-scoped advisory lock (`pg_advisory_xact_lock`), and safely blocks deletion (`409`) when subcategories or assigned articles exist.
- [x] Implemented `tags` module (`validation`, `repository`, `service`, `controller`, `routes`):
  - Public endpoints: `GET /api/v1/tags/public`, `GET /api/v1/tags/public/:slug` (explicit public DTO, published-only article counts with `status = PUBLISHED` and `publishedAt <= now`).
  - Admin endpoints (`tag.manage`): `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id`.
  - Auto-generates slugs when omitted, enforces unique `name` and `slug` (`409` + `P2002` backstop), preserves unchanged fields on partial updates, and safely blocks deletion (`409`) when assigned to any articles inside a row-locked transaction (`SELECT ... FOR UPDATE` on `tags` row to serialize against concurrent `article_tags` inserts despite `ON DELETE CASCADE`).
- [x] Registered `/api/v1/categories` and `/api/v1/tags` in `apps/api/src/server.ts`.

Files created in Batch 3C:
- `apps/api/src/utils/content-validation.ts`
- `apps/api/src/modules/categories/category.validation.ts`
- `apps/api/src/modules/categories/category.repository.ts`
- `apps/api/src/modules/categories/category.service.ts`
- `apps/api/src/modules/categories/category.controller.ts`
- `apps/api/src/modules/categories/category.routes.ts`
- `apps/api/src/modules/tags/tag.validation.ts`
- `apps/api/src/modules/tags/tag.repository.ts`
- `apps/api/src/modules/tags/tag.service.ts`
- `apps/api/src/modules/tags/tag.controller.ts`
- `apps/api/src/modules/tags/tag.routes.ts`

Files modified in Batch 3C:
- `apps/api/src/server.ts`

Checks actually run:
- `npx.cmd tsc -p apps/api/tsconfig.json --noEmit` — **passed** (exit 0).
- `git status --short` and `git diff apps/api/src/server.ts` reviewed (no unintended edits).

Tests deferred (not run):
- Public category/tag listing, slug lookup, inactive-category hiding (`404`), and published-only article counts.
- Category CRUD, slug auto-generation, duplicate slug (`409`), `position < 0` rejection (`400`), `isActive=false` preserving article relations, self-parent/circular hierarchy rejection (`400`), and concurrent reparenting serialization.
- Category delete blocked (`409`) when subcategories or articles exist.
- Tag CRUD, slug auto-generation, duplicate `name`/`slug` (`409`), and delete blocked (`409`) when assigned to articles (including concurrent assignment).
- Permission checks (`category.manage`, `tag.manage`), UUID validation (`400`), and query/boolean/pagination validation (`400`).

Next batches:
- [x] Batch 3A: Core Article Management API (officially accepted).
- [x] Batch 3B: Article Workflow and Revision Management (implemented below).

### Batch 3A — Core Article Management API (accepted)
Status: **implemented & accepted** (TypeScript check passed; API/runtime tests deferred)

Final validation fixes applied before acceptance:
- [x] Added `.strict()` to `createArticleSchema`, `updateArticleSchema`, nested author item schema, and nested category item schema in `apps/api/src/modules/articles/article.validation.ts`.
- [x] Replaced loose `Date.parse` validation on `dateFrom`/`dateTo` with strict calendar-validated `YYYY-MM-DD` (start-of-day/end-of-day UTC) or ISO datetime with timezone offset.

Changes completed:
- [x] Implemented `apps/api/src/modules/articles/` (`article.types.ts`, `article.validation.ts`, `article.repository.ts`, `article.service.ts`, `article.controller.ts`, `article.routes.ts`).
- [x] Registered `/api/v1/articles` in `apps/api/src/server.ts`.
- [x] Public endpoints (`GET /public`, `GET /public/:slug`) declared before `authenticate` and `/:id`, filtering strictly to `status = PUBLISHED` and `publishedAt <= now`, with explicit public DTO allow-lists (no `contentHtml`, `searchVector`, internal IDs, or user emails).
- [x] Admin CRUD endpoints using existing seeded permissions only (`article.create`, `article.view`, `article.update`, `article.delete`, `article.publish`), with permission-based ownership scoping (no hardcoded `super-admin` checks).
- [x] Strict Tiptap JSON validator with explicit node, mark, and attribute allowlists, HTTP/HTTPS URL checks on links/media/embeds/buttons, and bounded nesting depth (`20`) and node count (`5000`). Client-supplied `contentHtml` is ignored and stored as `null`.
- [x] Enforced `ACTIVE`-only authors, exactly one `PRIMARY` author when `authors` is provided (defaulting to creator on `POST`), inactive categories allowed on drafts, `0` categories allowed on drafts (`1` primary when non-empty; blocked clearing to `[]` on `PUBLISHED`/`SCHEDULED`), `READY` `IMAGE`-only `featuredImageId`, unique tags, and preserving existing `slug` when `title` changes without an explicit slug.
- [x] Row-locked transactions (`SELECT ... FOR UPDATE`), optional `expectedUpdatedAt` optimistic concurrency (`409` on mismatch), initial `ArticleRevision` (`version = 1`) on create and incremental revision append on content edits, and safe soft-archive (`DELETE /articles/:id` → `ARCHIVED`).

Files created in Batch 3A:
- `apps/api/src/modules/articles/article.types.ts`
- `apps/api/src/modules/articles/article.validation.ts`
- `apps/api/src/modules/articles/article.repository.ts`
- `apps/api/src/modules/articles/article.service.ts`
- `apps/api/src/modules/articles/article.controller.ts`
- `apps/api/src/modules/articles/article.routes.ts`

Files modified in Batch 3A:
- `apps/api/src/server.ts`

Checks actually run:
- `npx.cmd tsc -p apps/api/tsconfig.json --noEmit` — **passed** (exit 0).
- `git status --short` and `git diff apps/api/src/server.ts` reviewed (no unintended edits).

Tests deferred (not run):
- Public listing/filtering/slug lookup (draft/scheduled/archived hidden with `404`).
- Admin draft creation (default author, empty categories, slug auto-generation, duplicate slug `409`, `version = 1` revision).
- Strict Tiptap JSON validation (unknown nodes/marks/attrs, `javascript:` links, depth/node caps, `contentHtml` ignored).
- Author/category/tag/featured-image validation (`ACTIVE` authors, exactly 1 `PRIMARY` author, inactive category allowed on draft, `READY` image check, `PUBLISHED`/`SCHEDULED` primary category preservation).
- Partial `PATCH` preserving slug when only `title` changes, `expectedUpdatedAt` optimistic locking (`409`), revision increment under concurrent edits.
- Permission-based scoping (`article.publish` vs non-publisher creator/author visibility, edit/archive restrictions on non-draft statuses).
- Safe archive (`DELETE /articles/:id`) and duplicate archive rejection (`400`).

### Batch 3B — Article Workflow & Revision Management (accepted)
Status: **implemented & accepted** (TypeScript check passed; read-only review passed; API/runtime tests deferred)

Changes completed:
- [x] Added reusable `requireAnyPermission(requiredPermissions)` route-level gate in `apps/api/src/modules/auth/authorization.middleware.ts` (preserving `requirePermission` unchanged).
- [x] Aligned `DELETE /api/v1/articles/:id` route gate to `requireAnyPermission(["article.delete", "article.publish"])` (Option A) so publishers without `article.delete` can archive consistently with `PATCH /:id/status`.
- [x] Implemented `PATCH /api/v1/articles/:id/status` with `ARTICLE_ALLOWED_TRANSITIONS` matrix, transactional `FOR UPDATE` row lock, exact per-transition permission & ownership enforcement inside the transaction (zero hardcoded role-slug checks), optional `expectedUpdatedAt` optimistic concurrency (`409`), review/publish/archive metadata clearing (including clearing `publishedAt`, `publishedById`, `scheduledAt`, `reviewedById`, `reviewedAt` on `PUBLISHED → DRAFT` and `ARCHIVED → DRAFT` plus `archivedAt` on `ARCHIVED → DRAFT`).
- [x] Implemented transactional publish-readiness checks (`SCHEDULED`/`PUBLISHED`): non-empty title/slug, `hasMeaningfulTiptapContent()` (reusing `tiptapDocumentSchema` + requiring non-whitespace text or valid supported leaf node), 1 `ACTIVE` `PRIMARY` author, 1 `isActive: true` primary category locked with `FOR SHARE`, optional `featuredImageId` (`READY` + `IMAGE`), and strictly future `scheduledAt` for `SCHEDULED`.
- [x] Added active primary category `FOR SHARE` guard inside `updateArticle` (`PATCH /:id`) when replacing categories on an already `PUBLISHED` or `SCHEDULED` article.
- [x] Implemented `GET /api/v1/articles/:id/revisions` (paginated metadata without heavy `content` JSONB) and `GET /api/v1/articles/:id/revisions/:revisionId` (full snapshot, ownership-scoped, verifies `revision.articleId === id`).
- [x] Implemented `POST /api/v1/articles/:id/revisions/:revisionId/restore` (`DRAFT`-only rule, ownership check for non-publishers, optional `expectedUpdatedAt` `409`, re-validates revision content with `tiptapDocumentSchema`, checks slug conflict `409`, resets `contentHtml = null`, preserves status `DRAFT`/relations/SEO/history, and appends a new revision version).

Files modified in Batch 3B:
- `apps/api/src/modules/auth/authorization.middleware.ts`
- `apps/api/src/modules/articles/article.types.ts`
- `apps/api/src/modules/articles/article.validation.ts`
- `apps/api/src/modules/articles/article.repository.ts`
- `apps/api/src/modules/articles/article.service.ts`
- `apps/api/src/modules/articles/article.controller.ts`
- `apps/api/src/modules/articles/article.routes.ts`

Checks actually run:
- `npx.cmd tsc -p apps/api/tsconfig.json --noEmit` — **passed** (exit 0).
- `git status --short` and `git diff apps/api/src/modules/auth/authorization.middleware.ts` reviewed (no unintended edits).

Important deferred behavior:
- **Scheduled auto-publishing:** `SCHEDULED` stores and validates a future `scheduledAt` timestamp, and public routes never expose `SCHEDULED` articles. Scheduled articles will **not** automatically transition to `PUBLISHED` until a background scheduler worker is implemented in a future phase.

Tests deferred (not run):
- Status transition matrix (allowed, same-status `400`, unlisted `400`, permission `403`, ownership `403`, `expectedUpdatedAt` `409`).
- `DRAFT → IN_REVIEW → APPROVED → SCHEDULED / PUBLISHED`, unpublish (`PUBLISHED → DRAFT` clears `publishedAt`/`publishedById`/`reviewed*`), and `ARCHIVED → DRAFT` clears `archivedAt`/`published*`/`scheduledAt`/`reviewed*`.
- Publish readiness (empty paragraphs/tables/galleries rejected, valid media/text accepted, inactive primary category rejected, concurrent category deactivation race with `FOR SHARE`, suspended primary author rejected, past/missing `scheduledAt` rejected, `scheduledAt` on non-`SCHEDULED` rejected).
- `PATCH /:id` rejecting inactive primary category on already `PUBLISHED`/`SCHEDULED` articles.
- Revision list/detail pagination, cross-article `revisionId` mismatch (`404`), ownership scoping (`403`).
- Revision restore (`DRAFT`-only enforcement, `expectedUpdatedAt` `409`, slug conflict `409`, `contentHtml = null`, relations/SEO preserved, new version appended).
- `DELETE /:id` Option A with `article.publish`-only user.

## Batch 4 — Author Profiles API (implemented; migration & permission SQL pending approval)
Status: **implemented** (`prisma validate`, `prisma generate`, and `tsc --noEmit` passed; migration **NOT applied**; seed **NOT run**; API/runtime tests deferred)

Changes completed:
- [x] Added `AuthorProfile` 1:1 model to `prisma/schema.prisma` (`userId` unique with `onDelete: Restrict`, `avatarImageId` with `onDelete: SetNull`, no duplicated SEO fields; inverse relations on `User` and `MediaAsset`).
- [x] Generated offline migration SQL at `prisma/migrations/20261228162302_add_author_profiles/migration.sql` (NOT applied). Note: Prisma 7 removed `--from-schema-datamodel`/`--to-schema-datamodel`, so `--from-schema`/`--to-schema` was used offline with zero DB access.
- [x] Added `{ key: "author.manage", name: "Manage Authors", group: "CONTENT" }` to `prisma/seed.ts` (NOT executed).
- [x] Implemented `apps/api/src/modules/authors/` (`types`, `validation`, `repository`, `service`, `controller`, `routes`):
  - Public endpoints: `GET /public`, `GET /public/:slug`, `GET /public/:slug/articles` (requires `isActive = true` AND `user.status = ACTIVE`; published-only article counts/lists).
  - Admin endpoints (`author.manage`): `GET /`, `GET /:id`, `POST /`, `PATCH /:id` (excludes `userId` and `isActive`), `PATCH /:id/status` (sole activation toggle; preserves `ArticleAuthor` links).
  - Reuses existing `User` SEO fields read-only; strict social links allowlist (`twitter`, `x`, `linkedin`, `github`, `facebook`, `instagram`, `youtube`, `tiktok`, `medium`, `substack`); `READY` `IMAGE` avatar validation inside transaction.
- [x] Integrated article bylines (`article.types.ts`, `article.repository.ts`, `article.service.ts`) to prefer `AuthorProfile.displayName`, fall back to `User.name`, and set `slug` only when `AuthorProfile.isActive && User.status === ACTIVE` (never exposing `user.status`).
- [x] Mounted `/api/v1/authors` in `apps/api/src/server.ts`.

Pending separate approval (NOT executed):
- [ ] Apply migration `prisma/migrations/20261228162302_add_author_profiles/migration.sql`.
- [ ] Execute idempotent SQL to insert `author.manage` and assign it to `super-admin` only.

Files created in Batch 4:
- `prisma/migrations/20261228162302_add_author_profiles/migration.sql`
- `apps/api/src/modules/authors/author.types.ts`
- `apps/api/src/modules/authors/author.validation.ts`
- `apps/api/src/modules/authors/author.repository.ts`
- `apps/api/src/modules/authors/author.service.ts`
- `apps/api/src/modules/authors/author.controller.ts`
- `apps/api/src/modules/authors/author.routes.ts`

Files modified in Batch 4:
- `prisma/schema.prisma`
- `prisma/seed.ts`
- `apps/api/src/modules/articles/article.types.ts`
- `apps/api/src/modules/articles/article.repository.ts`
- `apps/api/src/modules/articles/article.service.ts`
- `apps/api/src/server.ts`

Checks actually run:
- `npx.cmd prisma validate` — **passed**.
- `npx.cmd prisma migrate diff --from-schema ... --to-schema ... --script --output ...` — **passed** (offline, zero DB access).
- `npx.cmd prisma generate` — **passed** (v7.10.1).
- `npx.cmd tsc -p apps/api/tsconfig.json --noEmit` — **passed** (exit 0).
- `git status --short` and `git diff prisma/schema.prisma prisma/seed.ts` reviewed.

Tests deferred (not run):
- Author profile creation (`ACTIVE` user required, duplicate `userId` `409`, auto-slug & duplicate slug `409`, `READY` image avatar check).
- Strict `PATCH /:id` rejecting `userId`, `isActive`, and unknown fields; preserving slug on `displayName` change.
- `PATCH /:id/status` toggling `isActive` while preserving `ArticleAuthor` links and leaving `User.status` untouched.
- Social links allowlist and unsafe URL rejection.
- Public author list/detail/articles hiding `isActive = false` or non-`ACTIVE` users (`404`), while published articles stay accessible.
- Article bylines preferring `displayName`, falling back to `User.name`, and returning `slug: null` for deactivated/inactive authors.

## Batch 5A — Media Library API (implemented, awaiting acceptance)

- [x] Implemented `GET /api/v1/media` with search, resource type and status filters, sorting, and pagination.
- [x] Implemented `GET /api/v1/media/:id` with variants and separate article featured-image and author avatar reference counts. Counts exclude embedded Tiptap images.
- [x] Implemented `PATCH /api/v1/media/:id` for editorial metadata, with required `expectedUpdatedAt` and atomic conflict detection.
- [x] Registered the media router under `/api/v1/media`.
- [x] Media routes use the existing authentication and `media.manage` middleware pattern.

Verification: API TypeScript check previously reported passed. Functional source review completed. API and database tests remain deferred.

Uploads, deletion, Cloudinary integration, and folders remain unimplemented. Batch 5A has not been officially accepted.

## Completed / implemented according to the project handoff

### Foundation
- [x] npm-workspaces monorepo established.
- [x] Root TypeScript configuration established.
- [x] Separate `apps/web`, `apps/admin`, and `apps/api` workspaces exist.
- [x] Shared packages for types, validation, constants, and utils exist.
- [x] Prisma 7 + PostgreSQL/Neon configured.
- [x] Prisma schema and initial migrations created and applied.
- [x] Article search vector GIN index/trigger restored and verified.
- [x] Prisma validation passed.
- [x] Initial Super Admin seed completed.

### Backend foundation
- [x] Express 5 API server and `/api/v1/health` endpoints.
- [x] Database health endpoint.
- [x] Helmet, CORS, JSON parsing, CSRF middleware, centralized error middleware.
- [x] Argon2id password helper.
- [x] Authentication: login, logout, current user, permissions, session hashing/revocation/expiry.
- [x] Login rate limiting and Zod request validation.
- [x] Authorization service and permission middleware.
- [x] User Management API implemented.
- [x] Role Management API implemented.
- [x] Permission Management API implemented.

### Verification known from prior work
- [x] API TypeScript checks passed after the User, Role, and Permission modules.
- [x] Authentication flows were exercised in Thunder Client.
- [x] User CRUD scenarios were tested, with some edge-case tests deferred.
- [x] Role management scenarios were tested.
- [x] Permission list, group filter, and single permission retrieval were tested.
- [ ] Permission-to-role assignment/removal tests were intentionally deferred.
- [ ] Some user deletion/session-revocation edge-case tests were intentionally deferred.

Do not claim every endpoint is fully tested. The owner has asked to defer remaining API tests and perform them later.

## Not yet implemented / remaining major work

- [ ] Article Management UI (Core API accepted in Batch 3A; runtime tests deferred).
- [ ] Article preview UI & scheduled-publish background worker (workflow & revision APIs implemented in Batch 3B; runtime tests deferred).
- [ ] Tiptap editor integration and affiliate-button extension.
- [ ] Category Management UI (API implemented in Batch 3C).
- [ ] Tag Management UI (API implemented in Batch 3C).
- [ ] Author Management UI (API implemented in Batch 4; migration & `author.manage` SQL pending approval; runtime tests deferred).
- [ ] Media library, Cloudinary integration, Sharp processing, variants, safe deletion.
- [ ] Affiliate link management, safe `/go/:affiliateLinkId` redirect, click tracking.
- [ ] Admin dashboard foundation and all management screens.
- [ ] Global design/theme draft and publish workflow.
- [ ] Navigation/menu management.
- [ ] Dynamic homepage and static page/section management.
- [ ] Public Next.js website and all public routes.
- [ ] SEO, sitemap, robots, redirects, structured data.
- [ ] Real article-view and affiliate-click analytics.
- [ ] Notifications and audit-log UI/workflows where required.
- [ ] Automated unit, integration, API, and end-to-end testing.
- [ ] Security review, accessibility, responsive QA, performance optimization.
- [ ] Production deployment, backups, restore verification, monitoring, documentation.

## Immediate next milestone
Await owner approval to apply `prisma/migrations/20261228162302_add_author_profiles/migration.sql` and execute the idempotent `author.manage` SQL for `super-admin`, then proceed to the next backend domain (**Affiliate Links & safe `/go/:affiliateLinkId` tracking** or **Media Library**).

## Testing policy agreed with owner
For the current implementation phase, the owner has chosen to defer routine Thunder Client/API endpoint testing until later. Continue implementing modules and run appropriate static checks (such as TypeScript and Prisma validation) when useful. Keep a clear list of deferred tests. Do not describe skipped tests as passed. A final dedicated testing phase is still required before production.

## Progress reporting
After each milestone, update:
- status (implemented / partially implemented / blocked);
- files changed;
- checks actually run and their results;
- tests deferred;
- next milestone.
