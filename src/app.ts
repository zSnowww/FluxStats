import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { serveStatic } from 'hono/bun';
import { github } from '@/routes/github';
import { renderGeneratorPage } from '@/pages/generator';

export const app = new Hono();

app.use(logger());

app.get('/', (c) => c.html(renderGeneratorPage()));
app.use(
  '/assets/*',
  serveStatic({
    root: './public',
    onFound: (_path, c) => c.header('Cache-Control', 'public, max-age=300'),
  }),
);

app.get('/health', (c) => c.json({ ok: true }));
app.route('/api/github', github);
