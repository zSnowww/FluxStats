import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { github } from '@/routes/github';
import { THEME_NAMES } from '@/themes';

export const app = new Hono();

app.use(logger());

app.get('/', (c) =>
  c.html(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FluxStats</title></head>
<body style="font-family:system-ui;max-width:640px;margin:40px auto;padding:0 16px">
  <h1>FluxStats</h1>
  <p>Dynamic SVG cards for your README.</p>
  <pre>![stats](${new URL(c.req.url).origin}/api/github/stats?username=octocat)
![languages](${new URL(c.req.url).origin}/api/github/languages?username=octocat)
![contributions](${new URL(c.req.url).origin}/api/github/contributions?username=octocat)</pre>
  <p>Themes: ${THEME_NAMES.join(', ')}</p>
</body>
</html>`),
);

app.get('/health', (c) => c.json({ ok: true }));
app.route('/api/github', github);
