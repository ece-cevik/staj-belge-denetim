import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { tohumla } from './tohum';
import { api } from './uygulama';

await tohumla();
const app = new Hono();
app.use(async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'no-referrer');
  if (process.env.NODE_ENV === 'production') c.header('Strict-Transport-Security', 'max-age=31536000');
});
app.route('/', api);
app.use(compress());
app.use(serveStatic({ root: process.env.SITE_KLASORU ?? 'dist', onFound: (yol, c) => { c.header('Cache-Control', /[\\/]assets[\\/]/.test(yol) ? 'public, max-age=31536000, immutable' : /[\\/]motor[\\/]/.test(yol) ? 'public, max-age=86400' : 'no-cache'); } }));
app.notFound((c) => c.text('Sayfa bulunamadı.', 404));
const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, () => console.log(`http://localhost:${port}`));
