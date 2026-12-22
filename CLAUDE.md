# Energo Sys admin panel

React panel and API for the public site in `../energo-sys-ui`. One Cloudflare Worker, `energo-sys-admin`, serves both. The interface and every message are in Albanian.

## Commands

- First, in `../energo-sys-ui`: `npm run db:migrate`, then `npm run db:seed` (local database and photos, shared by both projects)
- `npm run dev`: panel and API on http://localhost:5180, signed in as a local user
- `LOCAL_STATE=<copied folder> PORT=5181 npm run dev -- --bypass-lock`: a second server on a copy of the database, for browser tests
- `npm test`: API tests inside the Workers runtime, on a separate temporary database
- `npm run check`, `npm run build`
- `npx cf workers types`: after changing `cloudflare.config.ts`

## Structure

- `shared/schemas.ts`: Zod validation used by the panel and the API. Allowed content must match the types in `../energo-sys-ui/src/types`
- `shared/pages.ts`: the same for the static pages, one schema per page; it must match `../energo-sys-ui/src/types/page.ts`. Each section's form is in `src/components/pageSections.tsx`
- `worker/`: Hono API under `/api`. `routes/` per area, `db/` queries, `middleware/auth.ts` login
- `src/`: React panel. `layout/` shell, `pages/` screens, `components/` shared parts, `lib/useEditor.ts` draft and publish saving, `lib/useForm.ts` forms with one Save button, `i18n/sq.ts` repeated labels
- `src/lib/siteIcons.ts`: copy of the site icons; keep it equal to `../energo-sys-ui/src/components/icons.ts`
- Tables live in `../energo-sys-ui/db/migrations`; this project never defines its own

## Rules

- **Login:** Cloudflare Access signs users in; the API verifies the signed token itself. With `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` empty, it refuses everyone. Do not use `ctx.access`: Workers with static assets do not receive it
- The local user works only in development on `localhost`
- Every change runs in one transaction with its `audit_log` row. Updates start with `versionGuard`, so an old copy cannot overwrite a newer one
- Never put a client's personal data in `audit_log`
- Delete moves projects and articles to the trash as drafts; restoring keeps them drafts
- Services and static pages can be edited, not added or removed
- Saving a page keeps the edit in `pages.draft` while the live version stays online; publishing writes the page and `page_sections` and clears the draft
- Photos are resized once at upload; the original is not kept. The sizes also appear in `../energo-sys-ui/db/photo-sizes.mjs`
- Empty facts are stored as NULL, and the site shows "Për t’u konfirmuar"
- Commit, push or deploy only when asked. Never touch other Workers or databases in the account

## Parts

- [x] 1: tables and API
- [x] 2: layout, Paneli, Projektet, Blogu
- [x] 3: Media, Shërbimet, Kërkesat, Cilësimet
- [x] 4: the public site reads the database
- [x] 5: Faqet, the static pages
