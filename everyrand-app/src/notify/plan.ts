import { currentCycle, nextPay, summaryFor, type Ledger } from '@/core/cycles';
import { addDays, atTime, DAY, toKey } from '@/core/dates';
import { goalPlan } from '@/core/money';
import { formatRand } from '@/core/rand';
import type { Cents, Goal, NotifKind } from '@/core/types';

export interface PlannedNotif {
  kind: NotifKind;
  at: number;
  body: string;
}

const HOUR = 3_600_000;
const WINDOW = 14 * DAY;

/** Everything to schedule from now for the next 14 days, from the user's switches. Pure. */
export function planNotifications(l: Ledger, outPaid: Record<string, string[]>, now: number): PlannedNotif[] {
  const on = l.notifPrefs.on;
  const out: PlannedNotif[] = [];
  const push = (kind: NotifKind, at: number, body: string) => {
    if (on[kind] && at > now && at <= now + WINDOW) out.push({ kind, at, body });
  };
  const cycle = currentCycle(l.cycles);
  if (!cycle) return out;
  const next = nextPay(l, l.cycles, now);
  const nextLands = next?.landsAt ?? null;
  const { summary, plans } = summaryFor(l, cycle, now, nextLands);
  const manual = l.outItems.filter((o) => !o.auto);
  const savedSoFar = (g: Goal) => l.moves.filter((m) => m.goalId === g.id).reduce((a, m) => a + m.amount, 0);

  const nudges = (start: number, unpaidNames: string[], owed: { name: string; plan: Cents }[]) => {
    const day = toKey(start);
    if (unpaidNames.length) {
      push('unpaidNudge', atTime(addDays(day, 2), '18:00'), unpaidNames.length === 1 ? `${unpaidNames[0]} isn't marked paid yet.` : `${unpaidNames.length} bills aren't marked paid yet.`);
    }
    if (owed.length) {
      push('savingsNotDone', atTime(addDays(day, 3), '18:00'), `${formatRand(owed[0].plan)} for ${owed[0].name} isn't moved yet.`);
    }
  };

  // This pay
  const paid = outPaid[cycle.id] ?? [];
  nudges(
    cycle.start,
    manual.filter((o) => !paid.includes(o.id)).map((o) => o.name),
    plans.filter((p) => p.plan > 0 && p.moved === null).map((p) => ({ name: p.goal.name, plan: p.plan })),
  );

  if (next) {
    const nextPlans = l.goals.map((g) => ({ name: g.name, plan: goalPlan(g, savedSoFar(g), next.key, l.settings).plan })).filter((p) => p.plan > 0);
    const saveTotal = nextPlans.reduce((a, p) => a + p.plan, 0);
    push('checkIn', next.landsAt, 'Got paid? How much came in?');
    if (saveTotal > 0) push('saveFirst', next.landsAt + HOUR, `Move ${formatRand(saveTotal)} to savings first.`);
    const countdownAt = atTime(addDays(next.paidOn, -3), l.notifPrefs.morningTime);
    const rate = summaryFor(l, cycle, countdownAt, nextLands).summary.safeToday;
    push('countdown', countdownAt, `3 days to payday. ${formatRand(Math.max(0, rate))} a day.`);
    if (summary.left > 0) push('sweep', atTime(addDays(next.paidOn, -1), '18:00'), `${formatRand(summary.left)} left before payday. Save it?`);
    const mid = cycle.start + (next.landsAt - cycle.start) / 2;
    push('halfway', atTime(toKey(mid), '12:00'), `Halfway to payday. ${formatRand(summary.left)} left.`);
    // Next pay: nothing is marked paid or moved yet.
    nudges(next.landsAt, manual.map((o) => o.name), nextPlans);
    for (const o of l.outItems.filter((x) => x.auto && x.schedule.kind === 'everyPay')) {
      push('debitHeadsUp', atTime(addDays(next.paidOn, -1), '18:00'), `${o.name} ${formatRand(o.amount)} comes off tomorrow.`);
    }
  }

  // Monthly debit orders
  for (const o of l.outItems) {
    if (!o.auto || o.schedule.kind !== 'monthly') continue;
    const d = new Date(now);
    for (let i = 0; i < 2; i++) {
      const dim = new Date(d.getFullYear(), d.getMonth() + i + 1, 0).getDate();
      const due = toKey(new Date(d.getFullYear(), d.getMonth() + i, Math.min(o.schedule.day, dim)).getTime());
      push('debitHeadsUp', atTime(addDays(due, -1), '18:00'), `${o.name} ${formatRand(o.amount)} comes off tomorrow.`);
    }
  }

  // Daily ones
  for (let i = 0; i <= 14; i++) {
    const day = addDays(toKey(now), i);
    const m = atTime(day, l.notifPrefs.morningTime);
    if (!nextLands || m < nextLands) {
      const safe = summaryFor(l, cycle, m, nextLands).summary.safeToday;
      push('morning', m, `Safe to spend today: ${formatRand(Math.max(0, safe))}.`);
    }
    push('logReminder', atTime(day, l.notifPrefs.logTime), 'Anything to add from today?');
  }

  return out.sort((a, b) => a.at - b.at);
}

/** Text when a goal passes halfway or is reached by a move, otherwise null. */
export function milestoneFor(goal: Goal, before: Cents, after: Cents): string | null {
  if (before < goal.target && after >= goal.target) return `${goal.name} is reached.`;
  const half = goal.target / 2;
  if (before < half && after >= half) return `${goal.name} is halfway there.`;
  return null;
}
