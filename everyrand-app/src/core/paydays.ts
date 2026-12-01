import { addDays, atTime, daysBetween, weekday } from './dates';
import { holidayName, isWorkday } from './holidays';
import type { DateKey, Freq, PaySettings, Shift } from './types';

export interface ScheduledPay {
  key: DateKey; // scheduled day before the weekend/holiday rule
  paidOn: DateKey; // day after the rule
  reason: string | null; // why it moved, if it did
  landsAt: number; // paidOn at landTime
}

export function paysPerYear(f: Freq): number {
  return f === 'monthly' ? 12 : f === 'fortnightly' ? 26 : 52;
}

function rawKeys(s: PaySettings, from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  if (s.freq === 'monthly') {
    let y = Number(from.slice(0, 4));
    let m = Number(from.slice(5, 7));
    const endY = Number(to.slice(0, 4));
    const endM = Number(to.slice(5, 7));
    while (y < endY || (y === endY && m <= endM)) {
      const dim = new Date(y, m, 0).getDate();
      const day = s.monthDay === 'last' ? dim : Math.min(s.monthDay, dim);
      out.push(`${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
  } else {
    const step = s.freq === 'weekly' ? 7 : 14;
    let k: DateKey;
    if (s.freq === 'weekly') {
      k = addDays(from, (s.weekday - weekday(from) + 7) % 7);
    } else {
      // Without a known payday, fall back to a fixed one so the 14-day rhythm never drifts.
      const anchor = s.anchor ?? addDays('2026-01-01', (s.weekday - weekday('2026-01-01') + 7) % 7);
      const n = Math.floor(daysBetween(anchor, from) / 14);
      k = addDays(anchor, n * 14);
    }
    while (k <= to) {
      out.push(k);
      k = addDays(k, step);
    }
  }
  return out.filter((k) => k >= from && k <= to);
}

function applyShift(k: DateKey, shift: Shift): { paidOn: DateKey; reason: string | null } {
  if (shift === 'same' || isWorkday(k)) return { paidOn: k, reason: null };
  const w = weekday(k);
  const reason = holidayName(k) ?? (w === 6 ? 'a Saturday' : 'a Sunday');
  let d = k;
  while (!isWorkday(d)) d = addDays(d, shift === 'before' ? -1 : 1);
  return { paidOn: d, reason };
}

/** Paydays whose scheduled day falls in [from, to], sorted. */
export function scheduledPays(s: PaySettings, from: DateKey, to: DateKey): ScheduledPay[] {
  return rawKeys(s, from, to).map((key) => {
    const { paidOn, reason } = applyShift(key, s.shift);
    return { key, paidOn, reason, landsAt: atTime(paidOn, s.landTime) };
  });
}
