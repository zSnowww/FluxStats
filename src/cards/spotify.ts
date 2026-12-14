/**
 * Cards de Spotify. Reglas de Spotify para mostrar su contenido: las portadas
 * van completas (sin recortar, sin esquinas redondeadas, sin nada encima) y la
 * card lleva el ícono de Spotify en uno de sus colores oficiales. El enlace de
 * vuelta a Spotify va en el README, envolviendo la imagen.
 */
import type { SpotifyPlaylist, SpotifyTrack, TimeRange } from '@/spotify/client';
import type { Theme } from '@/themes';
import type { SpotifyCardStyle } from '@/domain/StatsSchema';
import { esc, truncate } from '@/lib/svg';
import { HEADER_BOTTOM, PADDING, renderFrame, svgDocument } from '@/cards/frame';

export interface SpotifyCardOptions {
  theme: Theme;
  hideBorder: boolean;
  animate: boolean;
  style?: SpotifyCardStyle;
}

const WIDTH = 450;
const SPOTIFY_GREEN = '#1ED760';
// Ícono de Spotify (simple-icons, CC0). Marca registrada de Spotify AB.
const SPOTIFY_ICON =
  'M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z';

export const RANGE_LABELS: Record<TimeRange, string> = {
  short_term: 'last 4 weeks',
  medium_term: 'last 6 months',
  long_term: 'last year',
};

const spotifyIcon = (x: number, y: number, size: number, color = SPOTIFY_GREEN) =>
  `<g transform="translate(${x}, ${y}) scale(${size / 24})"><path d="${SPOTIFY_ICON}" fill="${color}"/></g>`;

/** Portada completa; si no se pudo descargar, un cuadro neutro del tema. */
const cover = (uri: string | null, x: number, y: number, size: number, t: Theme) =>
  uri
    ? `<image href="${esc(uri)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${t.border}"/>`;

const duration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Fila de canción: [posición] portada, título, artistas y, opcional, duración. */
function trackRow(
  track: SpotifyTrack,
  i: number,
  y: number,
  size: number,
  t: Theme,
  opts: { rank?: boolean; duration?: boolean },
): string {
  const coverX = opts.rank ? PADDING + 24 : PADDING;
  const textX = coverX + size + 14;
  // SVG no mide texto: se estima el ancho por carácter (13px semibold ≈ 8px, 11px ≈ 6.4px).
  const right = WIDTH - PADDING - (opts.duration ? 44 : 0);
  const maxTitle = Math.floor((right - textX) / 8);
  const maxArtist = Math.floor((right - textX) / 6.4);
  return `<g class="row" style="animation-delay:${60 + i * 60}ms">
    ${opts.rank ? `<text class="small strong" x="${PADDING + 8}" y="${y + size / 2 + 4}" text-anchor="middle">${i + 1}</text>` : ''}
    ${cover(track.cover, coverX, y, size, t)}
    <text class="value" x="${textX}" y="${y + size / 2 - 3}">${esc(truncate(track.name, maxTitle))}</text>
    <text class="small" x="${textX}" y="${y + size / 2 + 13}">${esc(truncate(track.artists.join(', '), maxArtist))}</text>
    ${opts.duration ? `<text class="small" x="${WIDTH - PADDING}" y="${y + size / 2 + 4}" text-anchor="end">${duration(track.durationMs)}</text>` : ''}
  </g>`;
}

export function renderTopTracksCard(
  tracks: SpotifyTrack[],
  range: TimeRange,
  o: SpotifyCardOptions,
): string {
  if (o.style && o.style !== 'classic') {
    return renderStyledCard(
      { title: 'Top tracks', subtitle: RANGE_LABELS[range], tracks },
      o,
      o.style,
    );
  }
  const t = o.theme;
  const size = 40;
  const rowHeight = 52;
  const firstY = HEADER_BOTTOM + 16;

  const rows =
    tracks.length > 0
      ? tracks
          .map((track, i) => trackRow(track, i, firstY + i * rowHeight, size, t, { rank: true }))
          .join('\n')
      : `<text class="label" x="${PADDING}" y="${firstY + 20}">Not enough listening data yet</text>`;
  const bottom = tracks.length > 0 ? firstY + (tracks.length - 1) * rowHeight + size : firstY + 20;

  return renderFrame({
    width: WIDTH,
    height: bottom + PADDING,
    title: 'Top tracks',
    subtitle: `On Spotify · ${RANGE_LABELS[range]}`,
    theme: t,
    hideBorder: o.hideBorder,
    animate: o.animate,
    body: `${spotifyIcon(WIDTH - PADDING - 22, 22, 22)}\n${rows}`,
  });
}

export function renderPlaylistCard(
  playlist: SpotifyPlaylist,
  order: 'playlist' | 'recent',
  o: SpotifyCardOptions,
): string {
  if (o.style && o.style !== 'classic') {
    return renderStyledCard(
      {
        title: playlist.name,
        subtitle: `by ${playlist.owner} · ${plural(playlist.total, 'song')}`,
        tracks: playlist.tracks,
        playlist: { cover: playlist.cover, order },
      },
      o,
      o.style,
    );
  }
  const t = o.theme;
  const coverSize = 72;
  const headerBottom = PADDING + coverSize + 18;
  const size = 36;
  const rowHeight = 48;
  const listTitleY = headerBottom + 28;
  const firstY = listTitleY + 14;

  const rows = playlist.tracks
    .map((track, i) => trackRow(track, i, firstY + i * rowHeight, size, t, { duration: true }))
    .join('\n');
  const bottom =
    playlist.tracks.length > 0
      ? firstY + (playlist.tracks.length - 1) * rowHeight + size
      : listTitleY;
  const height = bottom + PADDING;

  const textX = PADDING + coverSize + 18;
  const body = `<rect x="0.5" y="0.5" rx="6" width="${WIDTH - 1}" height="${height - 1}" fill="${t.background}"
    stroke="${t.border}" stroke-opacity="${o.hideBorder ? 0 : 1}"/>
  ${cover(playlist.cover, PADDING, PADDING, coverSize, t)}
  <text class="small strong" x="${textX}" y="${PADDING + 18}">Playlist</text>
  <text class="title" x="${textX}" y="${PADDING + 42}">${esc(truncate(playlist.name, 30))}</text>
  <text class="subtitle" x="${textX}" y="${PADDING + 62}">by ${esc(truncate(playlist.owner, 24))} · ${plural(playlist.total, 'song')}</text>
  ${spotifyIcon(WIDTH - PADDING - 22, PADDING, 22)}
  <rect x="${PADDING}" y="${headerBottom}" width="${WIDTH - PADDING * 2}" height="1" fill="${t.border}"/>
  <text class="small strong" x="${PADDING}" y="${listTitleY}">${order === 'recent' ? 'Recently added' : 'Tracks'}</text>
  ${rows}`;

  return svgDocument({
    width: WIDTH,
    height,
    title: `${playlist.name} · Spotify playlist`,
    theme: t,
    animate: o.animate,
    body,
  });
}

interface StyledCardData {
  title: string;
  subtitle: string;
  tracks: SpotifyTrack[];
  playlist?: { cover: string | null; order: 'playlist' | 'recent' };
}

function renderStyledCard(
  { title, subtitle, tracks, playlist }: StyledCardData,
  o: SpotifyCardOptions,
  style: Exclude<SpotifyCardStyle, 'classic'>,
): string {
  const t = o.theme;
  const right = WIDTH - PADDING;
  const line = (y: number, x = PADDING) => `<path d="M${x} ${y}H${right}" stroke="${t.border}"/>`;
  let header: string;
  let rowY: number;
  let rows = tracks;
  let startRank = 1;

  if (style === 'editorial') {
    const lead = tracks[0];
    const featured = playlist ? playlist.cover : lead?.cover;
    const heading = playlist ? title : (lead?.name ?? title);
    const caption = playlist ? subtitle : (lead?.artists.join(', ') ?? subtitle);
    header = `<text class="eyebrow" x="24" y="33">${playlist ? 'SPOTIFY PLAYLIST' : 'ON REPEAT'}</text>
      ${cover(featured ?? null, 24, 55, 154, t)}
      <text class="rank strong" x="198" y="82">${playlist ? 'PLAYLIST' : lead ? '01' : ''}</text>
      <svg x="198" y="92" width="228" height="55">
        <text class="display" y="23">${esc(truncate(heading, 17))}</text>
        <text class="subtitle" y="48">${esc(truncate(caption, 31))}</text>
      </svg>
      ${line(162, 198)}
      <text class="small" x="198" y="185">${esc(playlist ? (playlist.order === 'recent' ? 'Recently added' : 'Tracks') : `Top tracks · ${subtitle}`)}</text>`;
    rowY = 226;
    if (!playlist && lead) {
      rows = tracks.slice(1);
      startRank = 2;
    }
  } else if (style === 'mixtape') {
    const artwork = playlist
      ? [playlist.cover, ...tracks.slice(0, 2).map((track) => track.cover)]
      : tracks.slice(0, 3).map((track) => track.cover);
    const tileSize = 130;
    const strip = artwork.map((uri, i) => cover(uri, 24 + i * 136, 115, tileSize, t)).join('');
    const labelY = artwork.length ? 270 : 127;
    header = `<text class="eyebrow" x="24" y="31">${playlist ? 'SPOTIFY PLAYLIST' : 'PERSONAL SELECTION'}</text>
      <svg x="24" y="42" width="402" height="47">
        <text class="display" y="34">${esc(truncate(playlist ? title : 'THE ROTATION', 17))}</text>
      </svg>
      ${line(94)}
      ${strip}
      <text class="eyebrow" x="24" y="${labelY}">${playlist?.order === 'recent' ? 'RECENTLY ADDED' : 'TRACKLIST'}</text>
      <text class="small" x="${right}" y="${labelY}" text-anchor="end">${esc(truncate(subtitle, 29))}</text>`;
    rowY = labelY + 12;
  } else {
    const headingX = playlist ? 75 : 38;
    header = `${
      playlist
        ? cover(playlist.cover, 24, 23, 38, t)
        : '<rect class="accent" x="24" y="24" width="3" height="32" rx="1.5"/>'
    }
      <text class="display" x="${headingX}" y="39">${esc(truncate(title, 25))}</text>
      <text class="subtitle" x="${headingX}" y="57">${esc(truncate(subtitle, 44))}</text>`;
    rowY = 73;
  }

  const rowHeight = style === 'mixtape' ? 24 : 43;
  const list = rows
    .map((track, i) => {
      const y = rowY + i * rowHeight;
      const rank = String(startRank + i).padStart(2, '0');
      const name = esc(truncate(track.name, style === 'mixtape' ? 29 : 38));
      const artists = track.artists.join(', ');
      const meta = playlist ? duration(track.durationMs) : rank;
      if (style === 'mixtape') {
        return `<g class="row" style="animation-delay:${i * 50}ms">
        <text class="small rank" x="24" y="${y + 16}">${rank}</text>
        <svg x="53" y="${y}" width="228" height="22"><text class="value" y="16">${name}</text></svg>
        <text class="small" x="${right}" y="${y + 16}" text-anchor="end">${esc(truncate(artists, 22))}</text>
      </g>`;
      }
      return `<g class="row" style="animation-delay:${i * 50}ms">
      ${cover(track.cover, PADDING, y, 34, t)}
      <svg x="70" y="${y}" width="312" height="34">
        <text class="value" y="13">${name}</text>
        <text class="small" y="29">${esc(truncate(artists, 51))}</text>
      </svg>
      <text class="small" x="${right}" y="${y + 21}" text-anchor="end">${meta}</text>
      ${i < rows.length - 1 ? line(y + 38, 70) : ''}
    </g>`;
    })
    .join('');
  const empty = tracks.length === 0;
  const height = rowY + (empty ? 24 : rows.length * rowHeight) + 15;
  const logoColor = style === 'mixtape' && t.background === '#fbfaf8' ? '#000000' : SPOTIFY_GREEN;

  return svgDocument({
    width: WIDTH,
    height,
    title: `${title} · Spotify · ${subtitle}`,
    theme: t,
    animate: o.animate,
    css: `
      .display { font-size: ${style === 'mixtape' ? 36 : style === 'editorial' ? 24 : 20}px; font-weight: 700; fill: ${t.title} }
      .eyebrow { font-size: 9px; font-weight: 700; letter-spacing: 1.5px; fill: ${t.text} }
      .rank, .accent { fill: ${t.accent} }
      .rank { font-size: 10px }
    `,
    body: `<rect x=".5" y=".5" width="${WIDTH - 1}" height="${height - 1}" rx="${style === 'mixtape' ? 3 : 12}" fill="${t.background}" stroke="${t.border}" stroke-opacity="${o.hideBorder ? 0 : 1}"/>
      ${header}
      ${spotifyIcon(right - 18, 18, 18, logoColor)}
      ${list}
      ${empty ? `<text class="label" x="24" y="${rowY + 16}">${playlist ? 'No tracks to show' : 'Not enough listening data yet'}</text>` : ''}`,
  });
}
