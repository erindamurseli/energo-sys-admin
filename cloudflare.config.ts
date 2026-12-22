import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' };

/**
 * Set to true, here and in ../energo-sys-ui/cloudflare.config.ts, once energo-sys.com is active in this
 * Cloudflare account (its nameservers are changed at Hostinger). A deploy fails before that.
 */
const DOMAIN_IS_ACTIVE = false;

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'energo-sys-admin',
    entrypoint,
    compatibilityDate: '2026-12-17',
    domains: DOMAIN_IS_ACTIVE ? ['admin.energo-sys.com'] : [],
    workersDev: true,
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      // Only a production build opens the online database (EU). The zeros are the local database,
      // shared with ../energo-sys-ui.
      DB: bindings.d1({ id: mode === 'production' ? 'e2764d9a-320c-4923-8d26-e09c8e143537' : '00000000-0000-0000-0000-000000000000', name: 'energo-sys' }),
      SITE_URL: bindings.text(
        mode === 'development'
          ? (process.env.SITE_URL ?? 'http://localhost:4321')
          : DOMAIN_IS_ACTIVE
            ? 'https://energo-sys.com'
            : 'https://energo-sys.erindamurseli.workers.dev',
      ),
      // Login attempts per minute: for one visitor, and for one account from anywhere.
      LOGIN_LIMIT: bindings.rateLimit({ namespace: '1002', simple: { limit: 5, period: 60 } }),
      ACCOUNT_LIMIT: bindings.rateLimit({ namespace: '1003', simple: { limit: 20, period: 60 } }),
    },
  },
}));
