# Development Rules and Quality Standards

## General
- Prefer small, cohesive, maintainable changes.
- Match the existing codebase style and patterns.
- Use TypeScript strict typing; avoid `any` unless justified and documented.
- Use ESM imports and `.js` suffixes for relative imports in the NodeNext API.
- Keep business logic out of route/controller files.
- Avoid duplicate helpers and duplicated permission/validation definitions.
- Do not add dependencies when existing packages can solve the problem.
- Do not introduce unrelated refactors during feature work.

## Backend
- Routes define HTTP method/path and middleware ordering.
- Controllers parse HTTP inputs, call services, and return responses.
- Services enforce business rules and throw the established `AppError` where appropriate.
- Repositories encapsulate Prisma/database operations.
- Validate all untrusted request input with Zod.
- Enforce authorization in the API, not only in the UI.
- Use transactions for multi-step writes requiring atomicity.
- Return safe user data; never return password hashes or raw session tokens.
- Keep error responses consistent with the existing centralized error middleware.
- Protect cookie-authenticated mutations with the established CSRF middleware.
- Preserve rate limits for sensitive/high-abuse endpoints.

## Database and Prisma
- Inspect existing schema and migrations before editing.
- Use explicit relation names where ambiguity exists.
- Add database constraints for invariants where feasible; service validation alone may not protect against concurrent writes.
- Consider unique constraints and indexes based on real access patterns.
- Never reset or destructively alter the production/Neon database.
- Never edit an already-applied migration casually; create a new migration for subsequent schema changes.
- Validate schema and inspect generated SQL before applying migrations.

## Frontend
- Use real API data; do not ship mock data as if it were persisted.
- Build reusable components and consistent design tokens.
- All editable website content and global theme settings must be database-driven.
- Include loading, empty, error, and success states.
- Forms need client feedback plus authoritative server-side validation.
- Build responsive layouts and keyboard-accessible controls.
- Do not hardcode editable brand content, global colors, or typography in page components.

## Security
- Never expose secrets, passwords, raw tokens, or cookies in logs or source control.
- Validate upload type, size, and content; do not trust file extensions alone.
- Sanitize rich text and validate embeds.
- Prevent open redirects; redirect only to stored and approved affiliate destinations.
- Apply rate limits and basic bot filtering to public tracking endpoints.
- Avoid unnecessary personal-data collection.
- Use safe deletion policies and audit important administrative actions.

## Verification
Run only commands appropriate to the change and report the exact result. Common checks may include:
```bash
npx tsc -p apps/api/tsconfig.json --noEmit
npx prisma validate
```

Use the actual scripts from `package.json`; do not invent script names. If tests are deferred by the owner, record them as deferred rather than passed. Before release, complete unit, integration, API, end-to-end, security, accessibility, responsive, and backup/restore verification.

## Git hygiene
- Do not overwrite user changes.
- Inspect `git status` and relevant diffs before broad edits.
- Do not commit `.env`, credentials, database dumps, or generated secrets.
- Keep commits focused and descriptive if asked to commit.
