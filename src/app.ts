import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { github } from '@/routes/github';
import { decor } from '@/routes/decor';
import { badges } from '@/routes/badges';
import { microcards } from '@/routes/microcards';
import { presets } from '@/routes/presets';
import { spotify } from '@/routes/spotify';
import { renderGeneratorPage } from '@/pages/generator';
import { renderErrorCard } from '@/cards/error';
import { DEFAULT_THEME, themes, type ThemeName } from '@/themes';

/**
 * App sin dependencias de un runtime concreto. En Vercel este es el punto de
 * entrada (default export) y la CDN sirve `public/` directamente.
 * En local, `src/bun.ts` le agrega los archivos estáticos.
 */
export const app = new Hono();

app.use(logger());

// Último recurso: un error no previsto en una card devuelve una card de error
// (200, caché corta) en lugar de un 500, que en un README se ve como imagen rota.
app.onError((err, c) => {
  console.error(err);
  if (!c.req.path.startsWith('/api/')) return c.text('Internal Server Error', 500);
  const theme = themes[c.req.query('theme') as ThemeName] ?? themes[DEFAULT_THEME];
  return c.body(renderErrorCard('Something went wrong, try again later', theme), 200, {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': 'public, max-age=60',
  });
});

app.get('/', (c) => c.html(renderGeneratorPage()));
app.get('/health', (c) => c.json({ ok: true }));
app.route('/api/github', github);
app.route('/api/decor', decor);
app.route('/api/badges', badges);
app.route('/api/microcards', microcards);
app.route('/api/badges/preset', presets);
app.route('/api/spotify', spotify);

export default app;
