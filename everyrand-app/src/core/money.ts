import { DAY, startOfDay } from './dates';
import { paysPerYear, scheduledPays } from './paydays';
import type { Cents, DateKey, Freq, Goal, OutItem, PaySettings, Spend } from './types';

/** What an out-first item takes from one pay. Monthly items are split across weekly or fortnightly pays. */
export function perPay(item: OutItem, freq: Freq): Cents {
  if (item.schedule.kind === 'everyPay' || freq === 'monthly') return item.amount;
  return Math.round((item.amount * 12) / paysPerYear(freq));
}

/** Amount to move to a goal this pay: what's left at the start of the pay ÷ pays left until the goal date, rounded up to R10. */
export function goalPlan(goal: Goal, savedAtCycleStart: Cents, cycleKey: DateKey, s: PaySettings): { plan: Cents; paysLeft: number } {
  const rem = Math.max(0, goal.target - savedAtCycleStart);
  const paysLeft = Math.max(1, goal.by < cycleKey ? 0 : scheduledPays(s, cycleKey, goal.by).length);
  const plan = rem <= 0 ? 0 : Math.min(rem, Math.ceil(rem / paysLeft / 1000) * 1000);
  return { plan, paysLeft };
}

export interface CycleInput {
  payIn: Cents;
  extraIn: Cents;
  carriedIn: Cents;
  outItems: OutItem[];
  plans: Cents[];
  spends: Spend[];
  sweeps: Cents;
  cycleStart: number;
  nextLandsAt: number | null;
  now: number;
  freq: Freq;
}

export interface CycleSummary {
  outTotal: Cents;
  saveTotal: Cents;
  spendingMoney: Cents;
  spent: Cents;
  spentToday: Cents;
  left: Cents;
  daysToCover: number;
  safeToday: Cents;
}

export function summarise(i: CycleInput): CycleSummary {
  const outTotal = i.outItems.reduce((a, o) => a + perPay(o, i.freq), 0);
  const saveTotal = i.plans.reduce((a, p) => a + p, 0);
  const spendingMoney = i.payIn + i.extraIn + i.carriedIn - outTotal - saveTotal;
  const today = startOfDay(i.now);
  const inCycle = i.spends.filter((x) => x.at >= i.cycleStart && x.at <= i.now);
  const spent = inCycle.reduce((a, x) => a + x.amount, 0);
  const spentToday = inCycle.filter((x) => x.at >= today).reduce((a, x) => a + x.amount, 0);
  const left = spendingMoney - spent - i.sweeps;
  const daysToCover = i.nextLandsAt ? Math.max(1, Math.ceil((i.nextLandsAt - today) / DAY)) : 1;
  const safeToday = Math.floor((left + spentToday) / daysToCover) - spentToday;
  return { outTotal, saveTotal, spendingMoney, spent, spentToday, left, daysToCover, safeToday };
}
