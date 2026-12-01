import { addDays } from './dates';
import type { CycleSummary } from './money';
import type { Cents, DateKey } from './types';

export type Verdict =
  | { answer: 'yes'; leftToday: Cents }
  | { answer: 'yesBut'; rateBefore: Cents; rateAfter: Cents }
  | { answer: 'no'; short: Cents; fitsAfter: DateKey | null; setAsidePerDay: Cents | null; byDate: DateKey | null };

export interface AffordContext {
  nextPaidOn: DateKey | null;
  nextSpendingMoney: Cents; // expected spending money next pay
  normalDaily: Cents; // a normal day's spending money
  today: DateKey;
}

/** "Can I afford it?" Never counts savings or out-first money as available. */
export function canIAfford(price: Cents, sum: CycleSummary, ctx: AffordContext): Verdict {
  if (price <= sum.safeToday) return { answer: 'yes', leftToday: sum.safeToday - price };
  const pool = sum.left + sum.spentToday;
  if (price <= sum.left) {
    return {
      answer: 'yesBut',
      rateBefore: Math.floor(pool / sum.daysToCover),
      rateAfter: Math.floor((pool - price) / sum.daysToCover),
    };
  }
  const short = price - sum.left;
  if (price <= ctx.nextSpendingMoney) {
    return { answer: 'no', short, fitsAfter: ctx.nextPaidOn, setAsidePerDay: null, byDate: null };
  }
  const setAsidePerDay = Math.max(1000, Math.ceil((ctx.normalDaily * 0.2) / 1000) * 1000);
  return { answer: 'no', short, fitsAfter: null, setAsidePerDay, byDate: addDays(ctx.today, Math.ceil(price / setAsidePerDay)) };
}
