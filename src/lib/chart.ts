const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-03-07" -> "Mar 7" (sin pasar por Date, para no depender de la zona horaria). */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${MONTHS[Number(m) - 1]} ${Number(d)}`;
}

export const monthName = (iso: string): string => MONTHS[Number(iso.slice(5, 7)) - 1] ?? '';

/**
 * Columnas donde empieza un mes nuevo. Si dos etiquetas quedan a menos de
 * `minGap` columnas, se descarta la primera (suele ser un mes parcial).
 */
export function monthTicks(
  firstDates: string[],
  minGap = 3,
): Array<{ index: number; label: string }> {
  const ticks: Array<{ index: number; label: string }> = [];
  let prev = '';
  firstDates.forEach((date, index) => {
    const month = date.slice(0, 7);
    if (month === prev) return;
    prev = month;
    const last = ticks.at(-1);
    if (last && index - last.index < minGap) ticks.pop();
    ticks.push({ index, label: monthName(date) });
  });
  return ticks;
}

/** Máximo "redondo" del eje, ajustado al dato: 37 -> 40, 224 -> 250. */
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const exp = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * exp >= value) ?? 10;
  return step * exp;
}

export function formatPercent(fraction: number): string {
  const p = fraction * 100;
  if (p < 0.1) return '<0.1%';
  return `${p < 10 ? p.toFixed(1).replace(/\.0$/, '') : Math.round(p)}%`;
}

export const formatInt = (n: number): string => n.toLocaleString('en-US');

/** "Sep 3 – Sep 14", con año si no es el actual: "Dec 28, 2025 – Jan 4". */
export function dateRange(start: string | null, end: string | null, now = new Date()): string {
  if (!start || !end) return '—';
  const year = String(now.getUTCFullYear());
  const fmt = (iso: string) =>
    iso.startsWith(year) ? shortDate(iso) : `${shortDate(iso)}, ${iso.slice(0, 4)}`;
  return start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;
}
