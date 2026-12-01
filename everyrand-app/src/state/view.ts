import { currentCycle, nextPay, streak, summaryFor, type GoalPlanRow, type Ledger } from '@/core/cycles';
import { DAY } from '@/core/dates';
import type { CycleSummary } from '@/core/money';
import type { ScheduledPay } from '@/core/paydays';
import type { Cents, Cycle } from '@/core/types';

export interface TodayView {
  cycle: Cycle;
  next: ScheduledPay | null;
  late: boolean;
  summary: CycleSummary;
  plans: GoalPlanRow[];
  streak: number;
  paidOutIds: string[];
  nextSpendingMoney: Cents; // expected spending money next pay, at usual pay
  normalDaily: Cents; // a normal day's spending money
}

export function todayView(l: Ledger, outPaid: Record<string, string[]>, now: number): TodayView | null {
  const cycle = currentCycle(l.cycles);
  if (!cycle) return null;
  const next = nextPay(l, l.cycles, now);
  const { summary, plans } = summaryFor(l, cycle, now, next?.landsAt ?? null);
  const plannedSavings = plans.reduce((a, p) => a + p.plan, 0);
  const nextSpendingMoney = l.settings.usualPay - summary.outTotal - plannedSavings;
  const cycleDays = next ? Math.max(1, Math.round((next.landsAt - cycle.start) / DAY)) : 30;
  return {
    cycle,
    next,
    late: next === null,
    summary,
    plans,
    streak: streak(l.cycles),
    paidOutIds: outPaid[cycle.id] ?? [],
    nextSpendingMoney,
    normalDaily: Math.floor(Math.max(0, nextSpendingMoney) / cycleDays),
  };
}
