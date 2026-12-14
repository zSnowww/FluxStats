// Servidor local con Bun. En Vercel no se usa: allí `src/app.ts` es la
// entrada y `public/` lo sirve la CDN.
import { Hono } from 'hono';
import { serveStatic } from 'hono/bun';
import { app } from '@/app';

const server = new Hono();

server.use('*', async (c, next) => {
  await next();
  if (process.env.NODE_ENV !== 'production') c.header('Cache-Control', 'no-store');
});

server.use(
  '/assets/*',
  serveStatic({
    root: './public',
    onFound: (_path, c) => c.header('Cache-Control', 'no-store'),
  }),
);
server.route('/', app);

export default {
  port: Number(process.env.PORT ?? 3100),
  fetch: server.fetch,
};
