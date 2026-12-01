import { addDays, weekday } from './dates';
import type { DateKey } from './types';

const FIXED: [number, number, string][] = [
  [1, 1, "New Year's Day"],
  [3, 21, 'Human Rights Day'],
  [4, 27, 'Freedom Day'],
  [5, 1, "Workers' Day"],
  [6, 16, 'Youth Day'],
  [8, 9, "National Women's Day"],
  [9, 24, 'Heritage Day'],
  [12, 16, 'Day of Reconciliation'],
  [12, 25, 'Christmas Day'],
  [12, 26, 'Day of Goodwill'],
];

/** Easter Sunday (anonymous Gregorian algorithm). */
function easter(y: number): DateKey {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const cache = new Map<number, Map<DateKey, string>>();

function holidaysFor(y: number): Map<DateKey, string> {
  const hit = cache.get(y);
  if (hit) return hit;
  const map = new Map<DateKey, string>();
  for (const [m, d, name] of FIXED) {
    const k = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    map.set(k, name);
    if (weekday(k) === 0) map.set(addDays(k, 1), `${name} (moved to Monday)`);
  }
  const e = easter(y);
  map.set(addDays(e, -2), 'Good Friday');
  map.set(addDays(e, 1), 'Family Day');
  cache.set(y, map);
  return map;
}

export function holidayName(k: DateKey): string | undefined {
  return holidaysFor(Number(k.slice(0, 4))).get(k);
}

export function isWorkday(k: DateKey): boolean {
  const w = weekday(k);
  return w !== 0 && w !== 6 && !holidayName(k);
}
