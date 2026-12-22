import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // A test server has its own cache, so it can run beside the normal one.
  cacheDir: process.env.LOCAL_STATE ? 'node_modules/.vite-test' : 'node_modules/.vite',
  plugins: [
    react(),
    tailwindcss(),
    // The website project owns the local database and photo storage. LOCAL_STATE points
    // browser tests at a copy, so they never touch it.
    cloudflare({
      persistState: { path: process.env.LOCAL_STATE ?? '../energo-sys-ui/db/.wrangler/state' },
      inspectorPort: false,
    }),
  ],
  server: { port: Number(process.env.PORT ?? 5180), strictPort: true },
});
