import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { app } from '@/app';
import { PlaylistQuerySchema, TopTracksQuerySchema } from '@/domain/StatsSchema';
import { fetchPlaylist, pickImage, type SpotifyTrack } from '@/spotify/client';
import { renderPlaylistCard, renderTopTracksCard } from '@/cards/spotify';
import { resolveTheme } from '@/themes';

const theme = resolveTheme('ryoku');
const opts = { theme, hideBorder: false, animate: false };

const track = (name: string, artists = ['Artist']): SpotifyTrack => ({
  name,
  artists,
  album: 'Album',
  cover: 'data:image/jpeg;base64,AAAA',
  durationMs: 185_000,
  url: 'https://open.spotify.com/track/x',
});

describe('pickImage', () => {
  const images = [640, 300, 64].map((w) => ({ url: `u${w}`, width: w, height: w }));

  it('uses the 64px cover for small thumbnails instead of the 300px one', () => {
    expect(pickImage(images, 40)?.url).toBe('u64');
    expect(pickImage(images, 72)?.url).toBe('u300');
  });

  it('falls back to the first image when sizes are unknown', () => {
    expect(pickImage([{ url: 'only', width: null, height: null }], 72)?.url).toBe('only');
  });
});

describe('Spotify query schemas', () => {
  it('accepts a playlist URL and extracts the ID', () => {
    const q = PlaylistQuerySchema.parse({
      id: 'https://open.spotify.com/playlist/0WbVza5sgx4Xk7Mx6vAL09?si=abc',
    });
    expect(q.id).toBe('0WbVza5sgx4Xk7Mx6vAL09');
    expect(q.order).toBe('recent');
  });

  it('maps friendly ranges to Spotify time ranges', () => {
    expect(TopTracksQuerySchema.parse({ range: 'long' }).range).toBe('long_term');
    expect(TopTracksQuerySchema.safeParse({ range: 'forever' }).success).toBe(false);
  });
});

describe('Spotify cards', () => {
  it('top tracks: ranks, covers kept intact and the Spotify icon', () => {
    const svg = renderTopTracksCard([track('One'), track('Two & Three')], 'short_term', opts);
    expect(svg).toContain('last 4 weeks');
    expect(svg).toContain('Two &amp; Three');
    expect(svg).toContain('preserveAspectRatio="xMidYMid meet"'); // sin recortar
    expect(svg).toContain('#1ED760');
  });

  it('truncates long titles before the card edge', () => {
    const long = "TIRADERA PA'L DOLAR PARALELO (PARALELO PARALA) EXTENDED";
    const svg = renderTopTracksCard([track(long)], 'short_term', opts);
    expect(svg).toContain('…');
    expect(svg).not.toContain('EXTENDED');
  });

  it('playlist: header, durations and an empty-cover fallback', () => {
    const svg = renderPlaylistCard(
      {
        name: 'Los mejores en esto.',
        owner: 'Juanjo',
        description: '',
        total: 60,
        cover: null,
        url: 'https://open.spotify.com/playlist/x',
        tracks: [{ ...track('Song'), addedAt: '2026-11-01T00:00:00Z' }],
      },
      'recent',
      opts,
    );
    expect(svg).toContain('by Juanjo · 60 songs');
    expect(svg).toContain('3:05');
    expect(svg).toContain('Recently added');
  });
});

describe('Spotify data and routes', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.SPOTIFY_CLIENT_ID = 'id';
    process.env.SPOTIFY_CLIENT_SECRET = 'secret';
    process.env.SPOTIFY_REFRESH_TOKEN = 'refresh';
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it('orders a playlist by most recently added and skips local/unavailable tracks', async () => {
    const apiTrack = (name: string) => ({
      name,
      duration_ms: 1000,
      artists: [{ name: 'A' }],
      album: { name: 'Al', images: [] },
      external_urls: { spotify: 'u' },
    });
    const spy = spyOn(globalThis, 'fetch').mockImplementation((async (
      input: string | URL | Request,
    ) => {
      const url = String(input);
      if (url.includes('/api/token')) return Response.json({ access_token: 't', expires_in: 3600 });
      return Response.json({
        name: 'P',
        description: null,
        owner: { display_name: 'Juanjo', id: 'j' },
        images: [],
        external_urls: { spotify: 'u' },
        items: {
          total: 4,
          items: [
            { added_at: '2026-01-01T00:00:00Z', is_local: false, item: apiTrack('old') },
            { added_at: '2026-03-01T00:00:00Z', is_local: false, item: apiTrack('new') },
            { added_at: '2026-04-01T00:00:00Z', is_local: true, item: apiTrack('local') },
            { added_at: '2026-05-01T00:00:00Z', is_local: false, item: null },
          ],
        },
      });
    }) as unknown as typeof fetch);
    const result = await fetchPlaylist(
      `AAAAAAAAAAAAAAAAAAAA${Date.now() % 100}`.slice(0, 22),
      5,
      'recent',
    );
    spy.mockRestore();
    expect(result.isSuccess).toBe(true);
    if (result.isSuccess) expect(result.value.tracks.map((t) => t.name)).toEqual(['new', 'old']);
  });

  it('without credentials after token expiry, cards render a generic error (no internals leaked)', async () => {
    delete process.env.SPOTIFY_REFRESH_TOKEN;
    // La prueba anterior obtiene un access token válido durante una hora.
    const clock = spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * 60 * 60 * 1000);
    try {
      const res = await app.request('/api/spotify/top-tracks?range=long&count=3');
      const body = await res.text();
      expect(res.headers.get('content-type')).toContain('image/svg+xml');
      expect(body).toContain('Spotify is not available');
      expect(body).not.toContain('refresh');
    } finally {
      clock.mockRestore();
    }
  });
});
