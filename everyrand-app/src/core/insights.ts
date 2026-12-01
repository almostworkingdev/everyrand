import type { Category, Cents, Cycle, DateKey, Spend } from './types';

export interface CategoryTotal {
  category: Category;
  amount: Cents;
  share: number; // 0..1 of this pay's spending
}

/** Where the money went this pay: spending per category, biggest first. */
export function whereItWent(spends: Spend[], cycleStart: number, now: number): CategoryTotal[] {
  const totals = new Map<Category, Cents>();
  for (const s of spends) {
    if (s.at < cycleStart || s.at > now) continue;
    totals.set(s.category, (totals.get(s.category) ?? 0) + s.amount);
  }
  const all = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount, share: all ? amount / all : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export interface PastPay {
  payKey: DateKey;
  start: number;
  payIn: Cents;
  left: Cents;
  ok: boolean; // made it to payday
}

/** Finished pay cycles, newest first. */
export function pastPays(cycles: Cycle[]): PastPay[] {
  return cycles
    .filter((c) => c.closedLeft !== null)
    .sort((a, b) => b.start - a.start)
    .map((c) => ({ payKey: c.payKey, start: c.start, payIn: c.payIn, left: c.closedLeft as Cents, ok: (c.closedLeft as Cents) >= 0 }));
}
