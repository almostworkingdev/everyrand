import type { DateKey } from './types';

export const DAY = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(ms: number): DateKey {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight of a date key, as epoch ms. */
export function fromKey(k: DateKey): number {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function addDays(k: DateKey, n: number): DateKey {
  const [y, m, d] = k.split('-').map(Number);
  return toKey(new Date(y, m - 1, d + n).getTime());
}

export function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function weekday(k: DateKey): number {
  return new Date(fromKey(k)).getDay();
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: DateKey, b: DateKey): number {
  return Math.round((fromKey(b) - fromKey(a)) / DAY);
}

/** A date key at a HH:MM time, as epoch ms. */
export function atTime(k: DateKey, hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(fromKey(k));
  d.setHours(h || 0, m || 0, 0, 0);
  return d.getTime();
}

const W = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Thu 24 Dec" */
export function dayLabel(k: DateKey): string {
  const d = new Date(fromKey(k));
  return `${W[d.getDay()]} ${d.getDate()} ${M[d.getMonth()]}`;
}

/** "30 Apr" */
export function shortDate(k: DateKey): string {
  const d = new Date(fromKey(k));
  return `${d.getDate()} ${M[d.getMonth()]}`;
}
