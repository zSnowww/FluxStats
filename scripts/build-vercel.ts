// Build para Vercel con la Build Output API v3 (https://vercel.com/docs/build-output-api).
//
// El builder de Hono de Vercel compila archivo por archivo y no resuelve los
// alias de tsconfig (`@/…`), así que la función se desplegaba sin sus módulos.
// Aquí Bun empaqueta todo (alias, JSX, hono, zod) en un único archivo.
import { cp, mkdir, rm } from 'node:fs/promises';

const out = '.vercel/output';
const fn = `${out}/functions/index.func`;

await rm(out, { recursive: true, force: true });
await mkdir(fn, { recursive: true });

const result = await Bun.build({
  entrypoints: ['src/app.ts'],
  outdir: fn,
  naming: 'index.js',
  target: 'bun',
  format: 'esm',
  sourcemap: 'linked',
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

await Bun.write(`${fn}/package.json`, JSON.stringify({ type: 'module' }));
await Bun.write(
  `${fn}/.vc-config.json`,
  JSON.stringify(
    {
      handler: 'index.js',
      runtime: 'bun1.x',
      launcherType: 'Nodejs',
      shouldAddHelpers: true,
      shouldAddSourcemapSupport: true,
      framework: { slug: 'hono' },
    },
    null,
    2,
  ),
);

// `public/` se sirve desde la CDN.
await cp('public', `${out}/static`, { recursive: true });

// Todo lo que no sea un archivo estático va a la función, conservando la ruta original.
await Bun.write(
  `${out}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        { handle: 'filesystem' },
        {
          src: '/(.*)',
          dest: '/',
          transforms: [{ type: 'request.path', op: 'set', args: '/$1' }],
        },
      ],
    },
    null,
    2,
  ),
);

const size = (await Bun.file(`${fn}/index.js`).size) / 1024;
console.log(`Built ${out} (function: ${size.toFixed(0)} KB)`);
