# AI Coding Agent Instructions

## Mission
You are the implementation agent for `blog-platform`, a custom, database-driven blog and affiliate publishing platform. Work in the existing repository. Do not recreate the project from scratch.

Read these files before making changes:
1. `PROJECT_SPEC.md`
2. `ARCHITECTURE.md`
3. `DATABASE.md`
4. `DEVELOPMENT_RULES.md`
5. `PROGRESS.md`

The repository and its actual source code are the source of truth for implementation status. If a document conflicts with existing code, stop and report the conflict before changing architecture or data.

## Required workflow
For every task:
1. Inspect the relevant existing files and package scripts first.
2. Summarize the intended change and identify affected modules.
3. Check existing conventions, imports, naming, error handling, validation, and API response shapes.
4. Implement one coherent module or milestone at a time.
5. Reuse existing utilities, middleware, Prisma models, shared packages, and patterns.
6. Run the relevant TypeScript/build/lint checks available in the repository.
7. Add or update tests for the changed behavior where practical. Do not claim a feature is tested unless tests were actually run and passed.
8. Review the diff for regressions, security issues, duplicate logic, and accidental unrelated changes.
9. Update `PROGRESS.md` with completed work, verification performed, and remaining work.
10. Report changed files, commands run, results, known limitations, and the next recommended task.

Do not silently skip a failed check. Explain the failure and fix it before marking the task complete.

## Scope and product rules
- Build a custom publishing platform, not an eCommerce store.
- Do not add inventory, cart, checkout, orders, payment processing, paid memberships, subscriptions, or paywalls.
- Do not use WordPress, Strapi, Sanity, Payload CMS, or another external CMS.
- Affiliate links point to external merchants. Do not build commission accounting in the initial version.
- Published articles are public and free to read.
- The admin dashboard manages editable content and supported design settings.
- Use predefined, configuration-driven page sections. Do not build a free-form drag-and-drop page builder.
- All editable public content and global design configuration must be persisted in PostgreSQL and loaded through the API. Do not substitute mock data for production functionality.

## Safety and approval boundaries
Ask before:
- deleting or destructively rewriting data, migrations, or existing modules;
- changing the agreed architecture or core technology stack;
- changing authentication/session/security behavior;
- adding a paid service, dependency with material cost, or external provider;
- changing environment variables or deployment infrastructure in a way that can affect production;
- running commands that reset, drop, truncate, or overwrite a database;
- changing existing database schema in a way that requires destructive migration.

Never expose, print, commit, or request secret values from `.env`, API keys, passwords, session cookies, or database credentials. Use placeholders in documentation and examples.

Do not run destructive database commands. Do not reset the Neon database.

## Existing project conventions
- Monorepo with npm workspaces.
- TypeScript, ESM imports with `.js` extensions in NodeNext API source.
- Backend: Express 5, modular REST API under `/api/v1`.
- Database: PostgreSQL + Prisma 7.
- Validation: Zod.
- Authentication: Argon2id password hashes and cookie-based sessions.
- Existing API middleware includes authentication, authorization, CSRF, validation, and centralized error handling.
- Follow existing folder structure and response conventions rather than introducing a second pattern.

## Current known backend modules
- Auth
- Users
- Roles
- Permissions

These modules have been implemented and TypeScript-checked according to the project handoff notes. Some endpoint tests were intentionally deferred. Verify the current repository before relying on this status.

## Implementation order
Follow the phase sequence in `PROJECT_SPEC.md` and `PROGRESS.md`. The next major backend domain is Article Management, unless the repository inspection reveals unfinished prerequisites.

## Communication
The project owner is learning while building. Explain important decisions briefly and clearly. Do not overwhelm them with unrelated alternatives. Do not proceed to a large unrelated phase without reporting the completed milestone and asking for direction when a decision is needed.
