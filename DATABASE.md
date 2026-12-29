# Database Guide

## Database technology
PostgreSQL with Prisma 7. Use UUID identifiers, foreign keys, unique constraints, indexes, appropriate delete policies, `Timestamptz(6)` timestamps, and JSONB for flexible structured content.

The actual executable schema is `prisma/schema.prisma`. Always inspect it before proposing or applying schema changes. This document is a guide, not a replacement for the schema.

## Existing known domain models
The current schema is known to include models for:
- User, Role, Permission, UserRole, RolePermission, Session;
- Article, ArticleAuthor, ArticleRevision, Category, ArticleCategory, Tag, ArticleTag;
- MediaAsset, MediaVariant;
- AffiliateLink, ArticleAffiliateLink, AffiliateClick;
- SiteSetting, DesignConfiguration, ThemePreset, NavigationMenu, MenuItem;
- Page, PageSection, Redirect, SitemapConfiguration, RobotsConfiguration;
- AnalyticsEvent, AnalyticsDailySummary, Notification, AuditLog.

Verify exact current names, fields, relations, indexes, and migration state in the repository before coding.

## Confirmed modeling decisions
- Article content: Tiptap JSONB is canonical; optional sanitized HTML may be stored for rendering.
- Article statuses include `DRAFT`, `IN_REVIEW`, `APPROVED`, `SCHEDULED`, `PUBLISHED`, and `ARCHIVED`.
- Each article has exactly one primary category and may have multiple secondary categories, represented through the `ArticleCategory` join model with an `isPrimary` flag. Verify how the exactly-one-primary invariant is enforced; do not assume a simple Prisma relation guarantees it.
- Affiliate links can be reused across multiple articles through `ArticleAffiliateLink`.
- Affiliate buttons have a configurable label (default previously chosen as `Check Price`), placement, and position.
- Media assets use Cloudinary as the selected provider, with processing status and variants.

## Identity and authorization
- User passwords are hashed with Argon2id. Never store plaintext passwords.
- Session tokens are random, stored as SHA-256 hashes, and the raw token is only sent in the HTTP-only cookie.
- Session expiration and revocation must be checked server-side.
- Role permissions are connected through `RolePermission`.
- Backend permission enforcement is mandatory.

## Migration safety
Before any schema change:
1. Inspect `prisma/schema.prisma` and recent migrations.
2. Explain the proposed change and its impact.
3. Check whether existing records need backfill.
4. Avoid destructive changes and preserve data.
5. Generate and inspect the migration SQL.
6. Never run `migrate reset`, `db push --force-reset`, DROP/TRUNCATE, or equivalent destructive operations without explicit owner approval.
7. Run Prisma validation and relevant TypeScript checks after changes.

## Environment safety
The repository uses environment variables such as `DATABASE_URL` and `DIRECT_URL`. Do not print, request, commit, or include their values in reports. Documentation must use placeholders only.
