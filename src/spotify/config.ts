/** Configuración de Spotify de la instancia. Se lee en cada uso, no al importar. */

/** ID de una playlist a partir de su ID, su URL o su URI. */
export const extractPlaylistId = (value: string): string =>
  value.match(/playlist[/:]([A-Za-z0-9]{22})/)?.[1] ?? value;

/**
 * Solo se sirven las playlists de SPOTIFY_PLAYLIST_IDS: el token también lee las
 * privadas, así que sin esta lista bastaría conocer un ID para verlas.
 */
export function isPlaylistAllowed(id: string): boolean {
  const allowed = (process.env.SPOTIFY_PLAYLIST_IDS ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(extractPlaylistId);
  return allowed.includes(id);
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WARN_DAYS = 30;

/**
 * Aviso si el refresh token vence pronto: dura 6 meses desde que se autorizó y
 * usarlo no lo extiende. null si falta la fecha o aún no toca avisar.
 */
export function refreshTokenWarning(
  authorizedAt: string | undefined,
  now = Date.now(),
): string | null {
  if (!authorizedAt) return null;
  const expires = new Date(authorizedAt);
  if (Number.isNaN(expires.getTime())) {
    return 'SPOTIFY_AUTHORIZED_AT is not a valid date; cannot track refresh token expiry';
  }
  const day = expires.getUTCDate();
  expires.setUTCMonth(expires.getUTCMonth() + 6);
  // 31 ago + 6 meses no existe: se usa el último día de febrero, no marzo.
  if (expires.getUTCDate() !== day) expires.setUTCDate(0);

  const days = Math.ceil((expires.getTime() - now) / DAY_MS);
  if (days > WARN_DAYS) return null;
  const date = expires.toISOString().slice(0, 10);
  return days > 0
    ? `Spotify refresh token expires in ${days} day(s) (${date}). Run: bun run spotify:auth`
    : `Spotify refresh token expired on ${date}. Run: bun run spotify:auth`;
}
