/**
 * Conteos diarios del calendario PÚBLICO de un perfil
 * (github.com/users/<login>/contributions), sin token.
 *
 * Por qué: si el usuario activa "Private contributions", ese calendario suma su
 * trabajo privado de forma anónima (incluido el de organizaciones). La API con
 * un token de solo lectura no lo ve. Es lo mismo que ve cualquier visitante.
 *
 * Es HTML, no una API: si GitHub cambia el marcado, `parsePublicCalendar`
 * devuelve vacío y quien lo use vuelve a los números de la API.
 */
import { AppError } from '@/domain/AppError';
import type { ContributionDay } from '@/domain/models';
import { failure, success, type Result } from '@/domain/Result';
import { TtlCache } from '@/lib/cache';

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

export function parsePublicCalendar(html: string): ContributionDay[] {
  // Conteo exacto: tooltip enlazado al día por `for="<id del td>"`.
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/<tool-tip\b([^>]*)>([^<]*)<\/tool-tip>/g)) {
    const id = attr(m[1]!, 'for');
    const text = m[2]!.trim();
    if (!id) continue;
    const n = text.match(/^([\d,]+) contributions? on /)?.[1];
    if (n) counts.set(id, Number(n.replace(/,/g, '')));
    else if (/^No contributions on /.test(text)) counts.set(id, 0);
  }

  const days: ContributionDay[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<td\b[^>]*ContributionCalendar-day[^>]*>/g)) {
    const tag = m[0];
    const date = attr(tag, 'data-date');
    const id = attr(tag, 'id');
    const level = Number(attr(tag, 'data-level'));
    if (!date || !id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    const parsedDate = new Date(`${date}T00:00:00Z`);
    if (
      !Number.isFinite(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date ||
      seen.has(date)
    )
      return [];
    seen.add(date);
    const count = counts.get(id);
    if (
      count === undefined ||
      !Number.isSafeInteger(count) ||
      !Number.isInteger(level) ||
      !(level >= 0 && level <= 4)
    )
      return [];
    days.push({
      date,
      weekday: new Date(`${date}T00:00:00Z`).getUTCDay(),
      count,
      level: level as ContributionDay['level'],
    });
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

/** Calendario público; `range` opcional para un año concreto (YYYY-MM-DD). */
async function loadPublicCalendar(
  login: string,
  range?: { from: string; to: string },
): Promise<Result<ContributionDay[], AppError>> {
  const url = new URL(`https://github.com/users/${encodeURIComponent(login)}/contributions`);
  if (range) url.search = new URLSearchParams(range).toString();
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'fluxstats', Accept: 'text/html', 'Accept-Language': 'en-US' },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return failure(AppError.external(`GitHub calendar responded ${res.status}`));
    const days = parsePublicCalendar(await res.text());
    if (days.length === 0) return failure(AppError.external('Could not read the public calendar'));
    return success(days);
  } catch (err) {
    return failure(AppError.external('Could not reach GitHub', { cause: String(err) }));
  }
}

/**
 * Sustituye conteo y nivel de cada día por los del calendario público. Los
 * días que el público no trae se quedan como estaban. Nunca baja un conteo:
 * si por algún motivo el público trae menos, se conserva el de la API.
 */
export function withPublicCounts(
  days: ContributionDay[],
  publicDays: ContributionDay[],
): ContributionDay[] {
  const byDate = new Map(publicDays.map((d) => [d.date, d]));
  return days.map((d) => {
    const p = byDate.get(d.date);
    return p && p.count > d.count ? { ...d, count: p.count, level: p.level } : d;
  });
}

// Una hora por perfil y rango, compartida por todas las cards de esta instancia.
const cache = new TtlCache<ContributionDay[]>(60 * 60 * 1000);
const pending = new Map<string, Promise<Result<ContributionDay[], AppError>>>();

export async function fetchPublicCalendar(
  login: string,
  range?: { from: string; to: string },
): Promise<Result<ContributionDay[], AppError>> {
  const key = `${login.toLowerCase()}:${range?.from ?? ''}:${range?.to ?? ''}`;
  const hit = cache.get(key);
  if (hit) return success(hit);
  const existing = pending.get(key);
  if (existing) return existing;
  const request = loadPublicCalendar(login, range)
    .then((result) => {
      if (result.isSuccess) cache.set(key, result.value);
      return result;
    })
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
