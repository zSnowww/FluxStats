import { constants } from 'node:fs';
import { mkdtemp, open, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

async function readPrivateEnv(path: string): Promise<string> {
  const file = await open(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  ).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (!file) return '';
  try {
    if (!(await file.stat()).isFile()) throw new Error('.env must be a regular file');
    await file.chmod(0o600);
    return await file.readFile('utf8');
  } finally {
    await file.close();
  }
}

/** Replace the Spotify credentials while preserving the rest of the env file. */
export async function saveSpotifyToken(path: string, token: string) {
  const lines = (await readPrivateEnv(path)).split('\n');
  const kept = lines.filter((line) => !/^SPOTIFY_(REFRESH_TOKEN|AUTHORIZED_AT)=/.test(line));
  while (kept.length && kept.at(-1) === '') kept.pop();
  kept.push(
    `SPOTIFY_REFRESH_TOKEN=${token}`,
    `SPOTIFY_AUTHORIZED_AT=${new Date().toISOString()}`,
    '',
  );

  const scratch = await mkdtemp(join(dirname(path), '.spotify-env-'));
  const replacement = join(scratch, 'env');
  try {
    await writeFile(replacement, kept.join('\n'), { flag: 'wx', mode: 0o600 });
    await rename(replacement, path);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
