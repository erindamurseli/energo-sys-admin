import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' };

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'energo-sys-admin',
    entrypoint,
    compatibilityDate: '2026-12-17',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      // Placeholder id shared with energo-sys-ui/db/wrangler.jsonc, so both projects open the
      // same local database. The real id replaces it when the online database is created.
      DB: bindings.d1({ id: '00000000-0000-0000-0000-000000000000', name: 'energo-sys' }),
      MEDIA: bindings.r2({ name: 'energo-sys-media' }),
      IMAGES: bindings.images(),
      SITE_URL: bindings.text(
        mode === 'development' ? 'http://localhost:4321' : 'https://energo-sys.erindamurseli.workers.dev',
      ),
      // Empty until Cloudflare Access is set up. The API refuses every request until then.
      ACCESS_TEAM_DOMAIN: bindings.text('' as string),
      ACCESS_AUD: bindings.text('' as string),
      // Signs in a local user on localhost. Never part of a production build.
      DEV_USER_EMAIL: bindings.text(mode === 'development' ? 'lokal@energo-sys.test' : ''),
    },
  },
}));
