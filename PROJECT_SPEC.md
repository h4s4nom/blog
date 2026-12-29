# Custom Blog & Affiliate Publishing Platform — Project Specification

## 1. Product overview

Build a fully custom blog and affiliate publishing platform with:
- a public website where visitors can read published articles for free;
- a private admin dashboard for authorized users to manage the website;
- a custom Express API and PostgreSQL database;
- reusable affiliate links that send readers to external merchants.

The platform publishes informative articles, reviews, recommendations, and buying guides. It is **not an eCommerce platform**.

### Confirmed product decisions

| Area | Decision |
|---|---|
| Business model | Multi-merchant affiliate links |
| Content niche | Multiple categories / general publishing |
| Product management | No inventory; manually managed affiliate links |
| Reader access | Published articles are free and public |
| Website management | Admin controls content, images, colors, typography, pages, and sections |
| Architecture | Custom modular monolith in a monorepo |
| Page composition | Predefined configurable sections, not drag-and-drop |

Explicitly out of scope: inventory, cart, checkout, orders, payment processing, subscriptions, paid memberships, paywalls, and initial commission accounting.

## 2. Technology and architecture

| Layer | Technology |
|---|---|
| Public website | Next.js + TypeScript |
| Admin dashboard | Next.js + TypeScript |
| Backend | Express 5 + TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Validation | Zod |
| Rich-text editor | Tiptap |
| Styling | Tailwind CSS |
| Image processing | Sharp |
| Authentication | Secure cookie-based sessions |
| API | Versioned REST |
| Deployment direction | Docker + Nginx |

Use a modular monolith. Do not introduce microservices without a genuine future need.

Expected monorepo layout:

```text
blog-platform/
  apps/
    web/
    admin/
    api/
  packages/
    types/
    validation/
    constants/
    utils/
  prisma/
    schema.prisma
    migrations/
    seed.ts
  infrastructure/
    docker/
    nginx/
  docs/
    architecture/
    database/
    api/
```

The existing repository may have additional or differently named files. Preserve the actual established structure unless a change is approved.

## 3. Public website

### Homepage
Build the homepage from configurable sections. Admins can enable/disable, edit, select content, choose supported layout variants, and reorder sections.

Supported homepage content includes:
- header and navigation;
- hero;
- featured, latest, and popular articles;
- category-based article sections;
- featured recommendations;
- editor's picks and trending topics;
- optional newsletter section;
- call-to-action;
- footer.

### Listing and discovery pages
- all articles;
- category, tag, and author pages;
- latest and popular articles;
- search results with pagination or load-more;
- responsive cards with image, title, excerpt, author, date, and category;
- configurable card variants.

### Single article page
Display title, subtitle, featured image, author, publication and update dates, rich article body, table of contents, reading time, media, affiliate buttons, affiliate disclosure, related articles, author biography, and social sharing.

### Public routes
```text
/
 /category/:slug
 /tag/:slug
 /article/:slug
 /author/:slug
 /search
 /latest
 /popular
 /about
 /contact
 /privacy-policy
 /terms-and-conditions
 /affiliate-disclosure
```

## 4. Admin dashboard

The admin dashboard must provide database-backed CRUD, filters, pagination, validation, loading/empty/success/error states, and backend-enforced authorization.

Required areas:
- Dashboard overview: article counts, drafts, categories, authors, views, affiliate clicks, top content, recent activity.
- Articles: create, edit, draft, preview, publish, schedule, archive, authors, SEO, revisions.
- Categories: CRUD, nesting, descriptions, images, ordering, SEO.
- Tags: CRUD, article assignment, associated articles.
- Authors: profiles, biographies, avatars, social links, article relationships.
- Media library: upload, preview, search, folders, alt text, optimization, reuse, safe deletion.
- Affiliate links: create, edit, activate/deactivate, reuse, click tracking.
- Homepage: sections, content, selected articles, ordering, visibility, layout variants.
- Pages: About, Contact, policies, and other static pages.
- Appearance: logo, colors, typography, header, footer, buttons, layout.
- SEO: global/page metadata, sitemap, redirects.
- Users and roles: dashboard accounts and granular permissions.
- Analytics: article views and affiliate clicks by date, article, and link.
- Settings and audit: global settings, notifications, administrative activity.

## 5. Article editor

Use Tiptap. Store the canonical editor document as JSONB in PostgreSQL. Sanitized HTML may be generated for public rendering, but the structured editor document remains the source of truth.

Required content blocks:
- paragraphs and H1–H6 headings;
- bold, italic, underline, links, inline formatting;
- images with alt text, caption, alignment, responsive display;
- galleries;
- supported video and safe embeds;
- tables, quotes, ordered and unordered lists;
- affiliate buttons;
- related-article blocks.

Create a custom Tiptap affiliate-button extension. Editors can select an existing saved affiliate link or enter a valid URL, choose label and supported style. Saved links can be reused across articles. When tracking is enabled, public buttons use the controlled redirect endpoint.

## 6. Design management

The public site must use database-driven design configuration for editable design values.

### Colors
Primary, secondary, accent, background, surface, heading, body, muted text, border, links, buttons, header, and footer colors. Provide color picker and HEX input.

### Typography
Configurable heading, body, navigation, and button fonts; H1–H6 and paragraph sizes; weights, line heights, letter spacing; predefined font library and supported Google Fonts integration.

### Header and footer
Logo, logo width, backgrounds, text colors, navigation labels/URLs/order/nesting, sticky header, mobile menu, footer logo/description/columns/links/social profiles/copyright.

### Buttons and layout
Button styles, radius, padding, font size, border and hover states; container/content widths; header height; section spacing; card shadows/radius; image aspect ratios; responsive grid settings.

### Draft and publish
Design settings must support draft and published configurations. Admins can preview before publishing. Apply validated design tokens through dynamic CSS variables.

## 7. Dynamic pages and sections

Use predefined component types with dedicated configuration forms, not an unrestricted drag-and-drop builder.

Suggested section types:
`HERO`, `FEATURED_ARTICLES`, `LATEST_ARTICLES`, `POPULAR_ARTICLES`, `CATEGORY_ARTICLES`, `EDITOR_PICKS`, `ARTICLE_GRID`, `ARTICLE_LIST`, `IMAGE_TEXT`, `CTA`, `NEWSLETTER`, `AFFILIATE_RECOMMENDATIONS`, `CUSTOM_CONTENT`.

Each section supports only relevant fields: title, description, images, colors, button label/URL, alignment, layout variant, visibility, and ordering. Static pages support multiple sections, page-level SEO, and draft/published states.

## 8. Affiliate management and tracking

Affiliate link fields include unique ID, label, merchant name, destination URL, affiliate URL, active/inactive status, creator, and timestamps.

Implement a controlled endpoint such as `GET /go/:affiliateLinkId`:
- validate the stored link;
- record click and article attribution when available;
- redirect to the approved affiliate URL using a temporary redirect;
- never accept an arbitrary untrusted redirect destination;
- rate-limit and apply basic bot filtering;
- avoid unnecessary personal-data collection.

Analytics include total clicks, clicks over time, clicks by article/link/merchant, and top-performing buttons. Clearly disclose affiliate relationships to readers.

## 9. SEO

Global settings: website title/default description, default Open Graph image, social metadata, canonical/robots configuration, sitemap, robots.txt.

Article/page settings: custom title/description, canonical URL, Open Graph image, index/follow controls, clean slugs, accurate structured data, breadcrumbs, social cards.

Only emit structured data that accurately describes published content.

## 10. Identity and permissions

Support multiple dashboard users and backend-enforced role-based access control. Suggested roles: `SUPER_ADMIN`, `ADMIN`, `EDITOR`, `WRITER`.

Example permission keys:
`article.create`, `article.edit`, `article.delete`, `article.publish`, `category.manage`, `tag.manage`, `author.manage`, `media.upload`, `media.delete`, `affiliate.manage`, `design.manage`, `homepage.manage`, `seo.manage`, `users.manage`, `settings.manage`, `analytics.view`.

Use Argon2id password hashing, HTTP-only secure cookies, session revocation, and CSRF protection for cookie-authenticated mutations.

## 11. Analytics

Track actual recorded events and database queries/aggregates, never hardcoded sample numbers presented as real analytics.

Article metrics: page views, estimated unique views, top articles/categories, views over time.

Affiliate metrics: total clicks, clicks by article/link/merchant, click trends.

Use privacy-conscious tracking.

## 12. Database

Use PostgreSQL + Prisma with normalized relational design, UUID primary keys, foreign keys, unique constraints, indexes, appropriate delete policies, TIMESTAMPTZ timestamps, and JSONB for editor documents and flexible section configuration.

Domain inventory:
- Identity: users, roles, permissions, user_roles, role_permissions, sessions, password reset tokens.
- Content: articles, revisions, authors, categories, tags, article-category/tag/author relations.
- Media: media assets, variants, folders.
- Affiliate: affiliate links, affiliate clicks.
- Website management: site/design settings, theme presets, menus/menu items, pages/page sections, homepage sections/items.
- SEO: article/site SEO, redirects.
- Analytics: article views, daily aggregates.
- System: notifications, audit logs.

The inventory is not a substitute for the executable Prisma schema. Validate schema and migrations and verify relationships.

## 13. Backend API

Use Express 5 + TypeScript, versioned under `/api/v1`.

Expected modules:
`auth`, `users`, `roles`, `permissions`, `articles`, `categories`, `tags`, `authors`, `media`, `affiliate-links`, `affiliate-clicks`, `homepage`, `pages`, `design-settings`, `site-settings`, `navigation`, `seo`, `analytics`, `notifications`, `audit-logs`.

Organize modules with routes, controllers, services, repositories, validation, types, and tests as appropriate. Controllers handle HTTP; services enforce business rules; repositories handle database access. Use Zod and centralized error handling.

## 14. Quality and production requirements

- Responsive and accessible public website and admin dashboard.
- Server-side validation and backend authorization.
- Reusable frontend components and consistent design tokens.
- No hardcoded editable content or global theme values in UI components.
- Pagination, filtering, sorting, and search for large admin lists.
- Loading, empty, success, and error states.
- Safe rich-text rendering and upload validation.
- Optimized images and appropriate caching.
- Migrations, backups, and tested restore procedures.
- Structured logs, audit trails, and production error monitoring.
- Unit, integration, API, and end-to-end tests for critical workflows.
- Environment-based configuration and secure secret handling.

## 15. Definition of done

The project is complete only when:
- visitors can browse published articles without accounts;
- authorized users can create, edit, preview, publish, and manage articles;
- the editor supports reusable affiliate buttons;
- affiliate buttons redirect to validated external URLs and clicks are tracked;
- admins manage categories, tags, authors, and media;
- admins manage logo, colors, typography, navigation, header, and footer;
- admins configure, reorder, preview, and publish homepage/page sections;
- SEO settings and redirects work;
- analytics use real recorded views and clicks;
- PostgreSQL and Express API are fully integrated;
- authentication, permissions, validation, migrations, and tests work.
