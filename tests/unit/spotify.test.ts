import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { app } from '@/app';
import { PlaylistQuerySchema, TopTracksQuerySchema } from '@/domain/StatsSchema';
import {
  fetchPlaylist,
  fetchTopTracks,
  pickImage,
  resetSpotifyState,
  type SpotifyTrack,
} from '@/spotify/client';
import { isPlaylistAllowed, refreshTokenWarning } from '@/spotify/config';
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

const PLAYLIST_ID = 'A'.repeat(22);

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
    process.env.SPOTIFY_ENABLED = 'true';
    process.env.SPOTIFY_CLIENT_ID = 'id';
    process.env.SPOTIFY_CLIENT_SECRET = 'secret';
    process.env.SPOTIFY_REFRESH_TOKEN = 'refresh';
    process.env.SPOTIFY_PLAYLIST_IDS = PLAYLIST_ID;
    delete process.env.SPOTIFY_AUTHORIZED_AT;
    resetSpotifyState();
  });
  afterEach(() => {
    process.env = { ...saved };
    resetSpotifyState();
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
    const result = await fetchPlaylist(PLAYLIST_ID, 5, 'recent');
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

  /** Simula Spotify y registra las URLs pedidas. */
  const mockSpotify = (api: (url: string) => Response, token?: () => Response) => {
    const urls: string[] = [];
    const spy = spyOn(globalThis, 'fetch').mockImplementation((async (
      input: string | URL | Request,
    ) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('/api/token'))
        return token?.() ?? Response.json({ access_token: 't', expires_in: 3600 });
      return api(url);
    }) as unknown as typeof fetch);
    const count = (part: string) => urls.filter((u) => u.includes(part)).length;
    return { urls, count, restore: () => spy.mockRestore() };
  };

  const apiTracks = Array.from({ length: 10 }, (_, i) => ({
    name: `t${i}`,
    duration_ms: 1000,
    artists: [{ name: 'A' }],
    album: { name: 'Al', images: [] },
    external_urls: { spotify: 'u' },
  }));
  const apiPlaylist = {
    name: 'P',
    description: null,
    owner: { display_name: 'J', id: 'j' },
    images: [],
    external_urls: { spotify: 'u' },
    items: {
      total: 10,
      items: apiTracks.map((item, i) => ({
        added_at: `2026-01-0${i}T00:00:00Z`,
        is_local: false,
        item,
      })),
    },
  };

  it('renders each style with the right covers on both SVG routes', async () => {
    const coverImages = (kind: string) =>
      [640, 64, 300].map((width) => ({
        url: `https://images.example/${kind}-${width}`,
        width,
        height: width,
      }));
    const item = {
      ...apiTracks[0]!,
      album: { name: 'Album', images: coverImages('track') },
    };
    const playlist = {
      ...apiPlaylist,
      images: coverImages('playlist'),
      items: { total: 1, items: [{ ...apiPlaylist.items.items[0]!, item }] },
    };
    const m = mockSpotify((url) => {
      if (url.startsWith('https://images.example/')) {
        return new Response(url.split('/').at(-1), { headers: { 'Content-Type': 'image/jpeg' } });
      }
      return Response.json(url.includes('/playlists/') ? playlist : { items: [item] });
    });
    const embedded = (name: string) =>
      `data:image/jpeg;base64,${Buffer.from(name).toString('base64')}`;
    try {
      for (const [style, title, px] of [
        ['editorial', 'ON REPEAT', 300],
        ['compact', 'Top tracks', 64],
        ['mixtape', 'THE ROTATION', 300],
      ] as const) {
        const top = await app.request(`/api/spotify/top-tracks?style=${style}`);
        const topSvg = await top.text();
        expect(top.headers.get('content-type')).toContain('image/svg+xml');
        expect(topSvg).toContain(title);
        expect(topSvg).toContain(embedded(`track-${px}`));
        const list = await app.request(`/api/spotify/playlist?id=${PLAYLIST_ID}&style=${style}`);
        const listSvg = await list.text();
        expect(listSvg).toContain(embedded(`playlist-${px}`));
        expect(listSvg).toContain(embedded(`track-${px}`));
      }
      expect(m.count('/me/top/tracks')).toBe(1);
      expect(m.count('/playlists/')).toBe(1);
      expect(m.count('-640')).toBe(0);
    } finally {
      m.restore();
    }
  });

  it('disables both public routes by default, even if the server has Spotify credentials', async () => {
    delete process.env.SPOTIFY_ENABLED;
    const m = mockSpotify(() => Response.json({}));
    try {
      for (const path of ['/top-tracks', `/playlist?id=${PLAYLIST_ID}`]) {
        const response = await app.request(`/api/spotify${path}`);
        expect(response.status).toBe(404);
        expect(response.headers.get('cache-control')).toBe('no-store');
      }
      expect(m.urls).toEqual([]);
    } finally {
      m.restore();
    }
  });

  it('never asks Spotify for a playlist outside the allowlist', async () => {
    const m = mockSpotify(() => Response.json(apiPlaylist));
    try {
      const other = await app.request(`/api/spotify/playlist?id=${'B'.repeat(22)}`);
      expect(await other.text()).toContain('not enabled');
      delete process.env.SPOTIFY_PLAYLIST_IDS;
      const unset = await app.request(`/api/spotify/playlist?id=${PLAYLIST_ID}`);
      expect(await unset.text()).toContain('not enabled');
      expect(m.urls).toEqual([]);
    } finally {
      m.restore();
    }
  });

  it('revokes access at once when a cached playlist leaves the allowlist', async () => {
    const m = mockSpotify(() => Response.json(apiPlaylist));
    try {
      expect((await fetchPlaylist(PLAYLIST_ID, 5, 'recent')).isSuccess).toBe(true);
      process.env.SPOTIFY_PLAYLIST_IDS = '';
      expect((await fetchPlaylist(PLAYLIST_ID, 5, 'recent')).isFailure).toBe(true);
    } finally {
      m.restore();
    }
  });

  it('reuses one API call across counts and orders, without mixing the orders', async () => {
    const m = mockSpotify((url) =>
      Response.json(url.includes('/playlists/') ? apiPlaylist : { items: apiTracks }),
    );
    const names = async (count: number, order: 'recent' | 'playlist') => {
      const r = await fetchPlaylist(PLAYLIST_ID, count, order);
      return r.isSuccess ? r.value.tracks.map((t) => t.name) : [];
    };
    try {
      expect(await names(2, 'recent')).toEqual(['t9', 't8']);
      expect(await names(3, 'playlist')).toEqual(['t0', 't1', 't2']);
      expect(m.count('/playlists/')).toBe(1);
      const top3 = await fetchTopTracks('short_term', 3);
      const top10 = await fetchTopTracks('short_term', 10);
      expect(top3.isSuccess && top3.value.length).toBe(3);
      expect(top10.isSuccess && top10.value.length).toBe(10);
      expect(m.count('/me/top/tracks')).toBe(1);
    } finally {
      m.restore();
    }
  });

  it('shares one call between simultaneous requests', async () => {
    const m = mockSpotify(() => Response.json({ items: apiTracks }));
    try {
      await Promise.all([1, 2, 3].map((n) => fetchTopTracks('short_term', n)));
      expect(m.count('/me/top/tracks')).toBe(1);
    } finally {
      m.restore();
    }
  });

  it('stops calling Spotify until Retry-After passes', async () => {
    const m = mockSpotify(
      () => new Response('', { status: 429, headers: { 'Retry-After': '120' } }),
    );
    const start = Date.now();
    const clock = spyOn(Date, 'now').mockReturnValue(start);
    try {
      await fetchTopTracks('short_term', 5);
      clock.mockReturnValue(start + 119_000);
      await fetchTopTracks('long_term', 5);
      expect(m.count('/me/top/tracks')).toBe(1);
      clock.mockReturnValue(start + 121_000);
      await fetchTopTracks('long_term', 5);
      expect(m.count('/me/top/tracks')).toBe(2);
    } finally {
      clock.mockRestore();
      m.restore();
    }
  });

  it('does not retry a rejected refresh token, but tries a new one', async () => {
    const m = mockSpotify(
      () => Response.json({ items: [] }),
      () => Response.json({ error: 'invalid_grant' }, { status: 400 }),
    );
    try {
      const first = await fetchTopTracks('short_term', 5);
      expect(first.isFailure && first.error.message).toContain('invalid_grant');
      await fetchTopTracks('long_term', 5);
      expect(m.count('/api/token')).toBe(1);
      process.env.SPOTIFY_REFRESH_TOKEN = 'new';
      await fetchTopTracks('short_term', 5);
      expect(m.count('/api/token')).toBe(2);
    } finally {
      m.restore();
    }
  });

  it('accepts IDs, URLs and URIs in the allowlist', () => {
    const [a, b, c] = ['A', 'B', 'C'].map((l) => l.repeat(22)) as [string, string, string];
    process.env.SPOTIFY_PLAYLIST_IDS = `${a}, https://open.spotify.com/playlist/${b}?si=x,spotify:playlist:${c}`;
    for (const id of [a, b, c]) expect(isPlaylistAllowed(id)).toBe(true);
    expect(isPlaylistAllowed('D'.repeat(22))).toBe(false);
  });
});

describe('refreshTokenWarning', () => {
  const at = (d: string) => Date.parse(d);

  it('warns only in the last 30 days and after expiry', () => {
    const auth = '2026-01-15T00:00:00Z';
    expect(refreshTokenWarning(auth, at('2026-06-01T00:00:00Z'))).toBeNull();
    expect(refreshTokenWarning(auth, at('2026-07-05T00:00:00Z'))).toContain(
      'in 10 day(s) (2026-07-15)',
    );
    expect(refreshTokenWarning(auth, at('2026-07-16T00:00:00Z'))).toContain(
      'expired on 2026-07-15',
    );
  });

  it('handles month ends, missing and invalid dates', () => {
    expect(refreshTokenWarning('2026-08-31T00:00:00Z', at('2027-02-20T00:00:00Z'))).toContain(
      '2027-02-28',
    );
    expect(refreshTokenWarning(undefined)).toBeNull();
    expect(refreshTokenWarning('nope')).toContain('not a valid date');
  });
});
