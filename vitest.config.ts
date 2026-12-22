import { readdir, readFile } from 'node:fs/promises';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// The website project owns the tables and the example content. `npm run db:seed` there
// writes the seed file, so the API is tested with the same content the site shows.
const site = '../energo-sys-ui';

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      config: true,
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations(`${site}/db/migrations`),
          TEST_SEED: (await readFile(`${site}/db/.wrangler/seed.sql`, 'utf8')).trim().split('\n'),
          TEST_PHOTO_FILES: (await readdir(`${site}/public/media`, { recursive: true })).map((file) => file.replaceAll('\\', '/')),
        },
      },
    })),
  ],
  test: { include: ['test/**/*.test.ts'] },
});
