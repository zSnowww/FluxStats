import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { chmod, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveSpotifyToken } from '../../scripts/spotify-env';

describe('Spotify credential file', () => {
  let scratch: string;
  let envPath: string;

  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'fluxstats-spotify-'));
    envPath = join(scratch, '.env');
  });

  afterEach(async () => {
    await rm(scratch, { recursive: true, force: true });
  });

  it('creates a private env file', async () => {
    await saveSpotifyToken(envPath, 'fixture-token');
    expect((await stat(envPath)).mode & 0o777).toBe(0o600);
    expect(await readFile(envPath, 'utf8')).toStartWith('SPOTIFY_REFRESH_TOKEN=fixture-token\n');
  });

  it('tightens permissions and keeps existing unrelated settings', async () => {
    await writeFile(envPath, '# config\nPORT=3100\nSPOTIFY_REFRESH_TOKEN=old\n');
    await chmod(envPath, 0o644);
    await saveSpotifyToken(envPath, 'replacement-token');
    expect((await stat(envPath)).mode & 0o777).toBe(0o600);
    expect(await readFile(envPath, 'utf8')).toMatch(
      /^# config\nPORT=3100\nSPOTIFY_REFRESH_TOKEN=replacement-token\nSPOTIFY_AUTHORIZED_AT=[^\n]+\n$/,
    );
  });

  it('leaves symlink targets alone', async () => {
    const target = join(scratch, 'other.env');
    await writeFile(target, 'PORT=3100\n');
    await symlink(target, envPath);
    await expect(saveSpotifyToken(envPath, 'fixture-token')).rejects.toThrow();
    expect(await readFile(target, 'utf8')).toBe('PORT=3100\n');
  });
});
