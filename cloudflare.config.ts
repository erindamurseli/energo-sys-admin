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
      // Login attempts per minute: for one visitor, and for one account from anywhere.
      LOGIN_LIMIT: bindings.rateLimit({ namespace: '1002', simple: { limit: 5, period: 60 } }),
      ACCOUNT_LIMIT: bindings.rateLimit({ namespace: '1003', simple: { limit: 20, period: 60 } }),
    },
  },
}));
