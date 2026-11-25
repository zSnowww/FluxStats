// Autoriza FluxStats a leer TU cuenta de Spotify una sola vez y guarda el
// refresh token en `.env` (sin imprimirlo). Uso: `bun run spotify:auth`
//
// Requisitos en la app de https://developer.spotify.com/dashboard:
//   - Redirect URI: http://127.0.0.1:8888/callback
//   - Tu cuenta en Settings → User Management (modo desarrollo)
//   - SPOTIFY_CLIENT_ID y SPOTIFY_CLIENT_SECRET en `.env`
import { randomBytes } from 'node:crypto';

const PORT = 8888;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/callback`;
// Solo lectura: tops, escuchado recientemente y playlists (propias, privadas y colaborativas).
const SCOPES = [
  'user-top-read',
  'user-read-recently-played',
  'playlist-read-private',
  // Necesario para leer playlists en las que colaboras.
  'playlist-read-collaborative',
];

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error('Falta SPOTIFY_CLIENT_ID o SPOTIFY_CLIENT_SECRET en .env');
  process.exit(1);
}

const state = randomBytes(16).toString('hex');
const authUrl = new URL('https://accounts.spotify.com/authorize');
authUrl.search = new URLSearchParams({
  response_type: 'code',
  client_id: clientId,
  scope: SCOPES.join(' '),
  redirect_uri: REDIRECT_URI,
  state,
}).toString();

async function exchange(code: string): Promise<string> {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
    }),
  });
  const body = (await res.json()) as {
    refresh_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !body.refresh_token) {
    throw new Error(
      `Spotify respondió ${res.status}: ${body.error_description ?? body.error ?? 'sin refresh token'}`,
    );
  }
  return body.refresh_token;
}

/** Reemplaza o agrega el refresh token y su fecha en .env sin tocar las demás líneas. */
async function saveToEnv(token: string) {
  const file = Bun.file('.env');
  const lines = (await file.exists()) ? (await file.text()).split('\n') : [];
  const kept = lines.filter((l) => !/^SPOTIFY_(REFRESH_TOKEN|AUTHORIZED_AT)=/.test(l));
  while (kept.length && kept.at(-1) === '') kept.pop();
  kept.push(
    `SPOTIFY_REFRESH_TOKEN=${token}`,
    `SPOTIFY_AUTHORIZED_AT=${new Date().toISOString()}`,
    '',
  );
  await Bun.write('.env', kept.join('\n'));
}

const done = Promise.withResolvers<void>();

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname !== '/callback') return new Response('Not found', { status: 404 });
    const page = (msg: string) =>
      new Response(
        `<!doctype html><meta charset="utf-8"><body style="font:16px system-ui;padding:40px">${msg}</body>`,
        {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        },
      );

    if (url.searchParams.get('state') !== state)
      return page('Estado inválido. Vuelve a ejecutar el script.');
    const error = url.searchParams.get('error');
    if (error) {
      done.reject(new Error(`Autorización cancelada: ${error}`));
      return page(`Autorización cancelada (${error}).`);
    }
    try {
      await saveToEnv(await exchange(url.searchParams.get('code') ?? ''));
      done.resolve();
      return page('Listo. Ya puedes cerrar esta pestaña y volver a la terminal.');
    } catch (err) {
      done.reject(err);
      return page('No se pudo obtener el token. Revisa la terminal.');
    }
  },
});

console.log('Abriendo el login de Spotify. Si no se abre solo, entra a:\n');
console.log(authUrl.toString(), '\n');
Bun.spawn(['xdg-open', authUrl.toString()], { stdout: 'ignore', stderr: 'ignore' });

const timeout = setTimeout(() => done.reject(new Error('Tiempo agotado (5 min).')), 5 * 60_000);
try {
  await done.promise;
  console.log('✓ Refresh token guardado en .env como SPOTIFY_REFRESH_TOKEN (no se muestra).');
  console.log(
    '  Vence en 6 meses. Copia también SPOTIFY_AUTHORIZED_AT al servidor para que avise.',
  );
} catch (err) {
  console.error(`✗ ${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
  server.stop();
}
