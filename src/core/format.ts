const UNITS = ['B', 'kB', 'MB', 'GB'];

/** File size as people read it: "1,2 GB". */
export function formatBytes(bytes: number): string {
  const power = bytes < 1 ? 0 : Math.min(Math.floor(Math.log10(bytes) / 3), UNITS.length - 1);
  const value = bytes / 1000 ** power;
  const maximumFractionDigits = power === UNITS.length - 1 ? 1 : 0;
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits })} ${UNITS[power]}`;
}

const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long ago something happened, or its date after a week. */
export function formatAgo(time: number, now: number): string {
  const elapsed = Math.max(0, now - time);
  if (elapsed < MINUTE) return 'agora';
  if (elapsed < HOUR) return relative.format(-Math.floor(elapsed / MINUTE), 'minute');
  if (elapsed < DAY) return relative.format(-Math.floor(elapsed / HOUR), 'hour');
  if (elapsed < 7 * DAY) return relative.format(-Math.floor(elapsed / DAY), 'day');
  return new Date(time).toLocaleDateString('pt-BR');
}

/** Fraction as a percentage with at most one decimal. */
export function formatPercent(fraction: number): string {
  return `${Number((fraction * 100).toFixed(1)).toLocaleString('pt-BR')}%`;
}

/** Fraction written as "4,3%", "4.3" or "4"; null when it is not a number. */
export function parsePercent(text: string): number | null {
  const digits = text.replace('%', '').replace(',', '.').trim();
  const value = digits === '' ? NaN : Number(digits);
  return Number.isFinite(value) ? value / 100 : null;
}

/** Colour written as "#ffd633", "FFD633" or "#fd3", in the format of a colour field. */
export function parseColor(text: string): string | null {
  const hex = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(text.trim())?.[1]?.toLowerCase();
  if (!hex) return null;
  return `#${hex.length === 3 ? hex.replace(/./g, '$&$&') : hex}`;
}
