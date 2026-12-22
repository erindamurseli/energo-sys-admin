import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import type { AppEnv } from './env.ts';
import { ApiFailure, notFound } from './errors.ts';
import { requireUser, sameOriginWrites } from './middleware/auth.ts';
import { auth } from './routes/auth.ts';
import { leads } from './routes/leads.ts';
import { media } from './routes/media.ts';
import { dashboard, settings } from './routes/overview.ts';
import { pages } from './routes/pages.ts';
import { posts } from './routes/posts.ts';
import { projects } from './routes/projects.ts';
import { services } from './routes/services.ts';
import { categories, tags } from './routes/taxonomy.ts';
import { users } from './routes/users.ts';

const jsonLimit = bodyLimit({
  maxSize: 512 * 1024,
  onError: () => {
    throw new ApiFailure(413, 'too_large', 'Përmbajtja është shumë e gjatë.');
  },
});

const app = new Hono<AppEnv>().basePath('/api');

app.use(secureHeaders());
app.use(async (c, next) => {
  await next();
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store');
});
app.use(sameOriginWrites);
// Photo uploads have their own, larger limit.
app.use((c, next) => (c.req.path === '/api/media' ? next() : jsonLimit(c, next)));

// Login and logout work without a session; everything after this line needs one.
app.route('/auth', auth);
app.use(requireUser);

app.route('/dashboard', dashboard);
app.route('/pages', pages);
app.route('/projects', projects);
app.route('/posts', posts);
app.route('/categories', categories);
app.route('/tags', tags);
app.route('/services', services);
app.route('/leads', leads);
app.route('/media', media);
app.route('/settings', settings);
app.route('/users', users);

app.notFound(() => {
  throw notFound();
});

app.onError((error, c) => {
  c.header('Cache-Control', 'no-store');
  if (error instanceof ApiFailure) {
    return c.json({ error: { code: error.code, message: error.message, fields: error.fields } }, error.status);
  }
  console.error(error);
  return c.json({ error: { code: 'server_error', message: 'Ndodhi një gabim. Provoni përsëri.' } }, 500);
});

export default app;
