# Energo Sys admin panel

React panel and API for the public site in `../energo-sys-ui`. One Cloudflare Worker, `energo-sys-admin`, serves both. The interface and every message are in Albanian.

## Commands

- First, in `../energo-sys-ui`: `npm run db:migrate`, then `npm run db:seed` (local database, shared by both projects)
- `npm run dev`: panel and API on http://localhost:5180, asks for a login, also locally
- `LOCAL_STATE=<copied folder> PORT=5181 npm run dev -- --bypass-lock`: a second server on a copy of the database, for browser tests
- `npm run admin:create`: creates an admin, or resets one who is locked out. Run it in a terminal; it asks for the password without showing it. `-- --remote <database id>` for the online database
- `npm test`: API tests inside the Workers runtime, on a separate temporary database
- `npm run check`, `npm run build`
- `npm run deploy`: test, build and deploy to the Worker `energo-sys-admin` (only when asked)
- `npx cf workers types`: after changing `cloudflare.config.ts`

## Structure

- `shared/schemas.ts`: Zod validation used by the panel and the API. Allowed content must match the types in `../energo-sys-ui/src/types`
- `shared/pages.ts`: the same for the static pages, one schema per page; it must match `../energo-sys-ui/src/types/page.ts`. Each section's form is in `src/components/pageSections.tsx`
- `worker/`: Hono API under `/api`. `routes/` per area, `db/` queries, `middleware/auth.ts` session and role checks
- `src/`: React panel. `layout/` shell, `pages/` screens, `components/` shared parts, `lib/useEditor.ts` draft and publish saving, `lib/useForm.ts` forms with one Save button, `i18n/sq.ts` repeated labels. Below `lg`, `components/SaveBar.tsx` keeps the save buttons at the bottom of the screen; there, fields use 16 px text (iPhones zoom in on less) and tap targets are 44 px (`tap` in `index.css`)
- `src/lib/siteIcons.ts`: copy of the site icons; keep it equal to `../energo-sys-ui/src/components/icons.ts`
- Tables live in `../energo-sys-ui/db/migrations`; this project never defines its own

## Rules

- **Login:** email and password. Hashes are PBKDF2 (`shared/password.ts`); 100 000 rounds is the most Workers allow, so passwords need 12 characters. The cookie is `__Host-`, HttpOnly, Secure, SameSite=Lax and lasts 7 days; the database keeps only its hash
- Every request reads the user from the database (`worker/db/sessions.ts`), so a disabled account or a changed role counts at once. In `worker/index.ts`, routes after `requireUser` need a session
- Only admins manage users and Cilësimet, and delete services (`requireAdmin`). Nobody can disable, demote or delete their own account, so one admin always remains
- Login limits: `LOGIN_LIMIT` per visitor, `ACCOUNT_LIMIT` per account
- Never put a password in Git, `audit_log`, a log or a command's arguments
- Every change runs in one transaction with its `audit_log` row. Updates start with `versionGuard`, so an old copy cannot overwrite a newer one
- Never put a client's personal data in `audit_log`
- Delete moves projects and articles to the trash as drafts; restoring keeps them drafts
- Static pages can be edited, not added or removed. Services can be edited and deleted (the user's wish, 24 December 2026), not added. Deleting is permanent: projects and articles of the service first move to another one (`moveTo`), customer requests stay without a service, and the last main service cannot be deleted
- Saving a page keeps the edit in `pages.draft` while the live version stays online; publishing writes the page and `page_sections` and clears the draft
- `services.parent_slug`: the six pages for one kind of work belong to a main service. They have the same form and buttons; the panel does not change the parent. Deleting a main service moves its pages to another main one
- **Photos without R2** (no payment card): `src/lib/photo.ts` resizes a chosen file in the browser to 480, 850 and 1400 px WebP plus `og.jpg`; the API checks them and saves each as base64 text in `media_files` (D1 allows 2 MB per row, 500 MB per database). The original is not kept. The first library is static files in `../energo-sys-ui/public/media/`, which the panel cannot delete. All photos show from `SITE_URL`, so the website must be deployed before the panel when either changes. `SITE_URL` and `img-src` in `public/_headers` must change together with the website's address
- Empty facts are stored as NULL, and the site hides them
- Commit, push or deploy only when asked. Never touch other Workers or databases in the account

## Parts

- [x] 1: tables and API
- [x] 2: layout, Paneli, Projektet, Blogu
- [x] 3: Media, Shërbimet, Kërkesat, Cilësimet
- [x] 4: the public site reads the database
- [x] 5: Faqet, the static pages
- [x] 6: login and Përdoruesit
