import { addDays, toKey } from './dates';
import { goalPlan, summarise, type CycleSummary } from './money';
import { scheduledPays, type ScheduledPay } from './paydays';
import type { Cents, Cycle, DateKey, ExtraIn, Goal, GoalMove, NotifPrefs, OutItem, PaySettings, Spend } from './types';

export interface Ledger {
  settings: PaySettings;
  notifPrefs: NotifPrefs;
  cycles: Cycle[];
  spends: Spend[];
  extras: ExtraIn[];
  moves: GoalMove[];
  outItems: OutItem[];
  goals: Goal[];
  lateKeys: DateKey[];
  settingsChangedAt?: number; // pays before this are never back-dated after a settings change
}

export interface GoalPlanRow {
  goal: Goal;
  plan: Cents;
  paysLeft: number;
  moved: Cents | null; // moved this cycle ("Done, I moved it"), null if not yet
  saved: Cents; // total saved so far
}

const byStart = (a: Cycle, b: Cycle) => a.start - b.start;
const sum = (xs: { amount: Cents }[]) => xs.reduce((a, x) => a + x.amount, 0);

/** The scheduled pay after a given payday key, ignoring late marks. */
export function payAfter(s: PaySettings, key: DateKey): ScheduledPay | null {
  return scheduledPays(s, addDays(key, 1), addDays(key, 70))[0] ?? null;
}

/** The pay that follows a cycle: after its payday, after it started, and after the last settings change. Ignores late marks. */
export function followingPay(l: Ledger, cur: Cycle): ScheduledPay | null {
  const after = Math.max(cur.start, l.settingsChangedAt ?? 0);
  return scheduledPays(l.settings, addDays(cur.payKey, 1), addDays(cur.payKey, 120)).find((p) => p.landsAt > after) ?? null;
}

/** The cycle a new user is in: the last pay that already landed. */
export function firstCycle(s: PaySettings, now: number, payIn: Cents): Cycle {
  const today = toKey(now);
  const landed = scheduledPays(s, addDays(today, -70), addDays(today, 7)).filter((p) => p.landsAt <= now);
  const p = landed[landed.length - 1];
  const payKey = p ? p.key : today;
  return { id: `c-${payKey}`, payKey, start: p ? p.landsAt : now, payIn, payConfirmed: true, carriedIn: 0, closedLeft: null };
}

/** Numbers for one cycle at a moment in time. */
export function summaryFor(l: Ledger, cycle: Cycle, now: number, nextLandsAt: number | null): { summary: CycleSummary; plans: GoalPlanRow[] } {
  const inCycle = l.moves.filter((m) => m.cycleId === cycle.id);
  const plans = l.goals.map((goal) => {
    const savedBefore = sum(l.moves.filter((m) => m.goalId === goal.id && m.cycleId !== cycle.id));
    const mine = inCycle.filter((m) => m.goalId === goal.id && m.kind === 'plan');
    const saved = sum(l.moves.filter((m) => m.goalId === goal.id));
    return { goal, ...goalPlan(goal, savedBefore, cycle.payKey, l.settings), moved: mine.length ? sum(mine) : null, saved };
  });
  const summary = summarise({
    payIn: cycle.payIn,
    extraIn: sum(l.extras.filter((e) => e.cycleId === cycle.id)),
    carriedIn: cycle.carriedIn,
    outItems: l.outItems,
    // Money moved this pay to a goal that was later deleted still left the account.
    plans: [...plans.map((p) => p.moved ?? p.plan), sum(inCycle.filter((m) => m.kind === 'plan' && !l.goals.some((g) => g.id === m.goalId)))],
    spends: l.spends,
    sweeps: sum(inCycle.filter((m) => m.kind === 'sweep')),
    cycleStart: cycle.start,
    nextLandsAt,
    now,
    freq: l.settings.freq,
  });
  return { summary, plans };
}

export function currentCycle(cycles: Cycle[]): Cycle | null {
  const open = cycles.filter((c) => c.closedLeft === null).sort(byStart);
  return open[open.length - 1] ?? null;
}

/** Freezes a cycle's leftover. Savings that were planned but never marked as moved stay in the leftover. */
function close(l: Ledger, cycles: Cycle[], cur: Cycle, at: number): Cycle {
  const { summary, plans } = summaryFor({ ...l, cycles }, cur, at - 1, null);
  const unmoved = plans.filter((p) => p.moved === null).reduce((a, p) => a + p.plan, 0);
  return { ...cur, closedLeft: summary.left + unmoved };
}

/** Closes finished cycles and opens any that are due, in order, carrying leftover or overspend forward. */
export function catchUp(l: Ledger, now: number): Cycle[] {
  let cycles = [...l.cycles].sort(byStart);
  for (let guard = 0; guard < 400 && cycles.length; guard++) {
    const cur = cycles[cycles.length - 1];
    const nx = followingPay(l, cur);
    if (!nx || l.lateKeys.includes(nx.key) || nx.landsAt > now) break;
    const closed = close(l, cycles, cur, nx.landsAt);
    cycles = [
      ...cycles.slice(0, -1),
      closed,
      { id: `c-${nx.key}`, payKey: nx.key, start: nx.landsAt, payIn: l.settings.usualPay, payConfirmed: false, carriedIn: closed.closedLeft ?? 0, closedLeft: null },
    ];
  }
  return cycles;
}

/** The next pay to expect, or null while the current pay is marked late. */
export function nextPay(l: Ledger, cycles: Cycle[], _now: number): ScheduledPay | null {
  const cur = currentCycle(cycles);
  if (!cur) return null;
  const nx = followingPay(l, cur);
  return nx && !l.lateKeys.includes(nx.key) ? nx : null;
}

/** "Got paid" before the scheduled time, or after a late mark: opens the next pay's cycle now. */
export function startEarly(l: Ledger, cycles: Cycle[], now: number, amount: Cents): Cycle[] {
  const cur = currentCycle(cycles);
  if (!cur) return cycles;
  const nx = followingPay(l, cur);
  if (!nx) return cycles;
  const closed = close(l, cycles, cur, now);
  return [
    ...cycles.filter((c) => c.id !== cur.id),
    closed,
    { id: `c-${nx.key}`, payKey: nx.key, start: now, payIn: amount, payConfirmed: true, carriedIn: closed.closedLeft ?? 0, closedLeft: null },
  ].sort(byStart);
}

/** "Not paid yet?": undoes the auto-opened cycle and reopens the previous one. */
export function markLate(l: Ledger, cycles: Cycle[]): { cycles: Cycle[]; lateKeys: DateKey[] } {
  const sorted = [...cycles].sort(byStart);
  const cur = currentCycle(sorted);
  if (!cur || sorted.length < 2) return { cycles, lateKeys: l.lateKeys };
  const rest = sorted.filter((c) => c.id !== cur.id);
  rest[rest.length - 1] = { ...rest[rest.length - 1], closedLeft: null };
  return { cycles: rest, lateKeys: [...l.lateKeys, cur.payKey] };
}

export function confirmPay(cycles: Cycle[], cycleId: string, amount: Cents): Cycle[] {
  return cycles.map((c) => (c.id === cycleId ? { ...c, payIn: amount, payConfirmed: true } : c));
}

/** Most recent closed cycles in a row that ended with money left. */
export function streak(cycles: Cycle[]): number {
  const closed = cycles.filter((c) => c.closedLeft !== null).sort(byStart);
  let n = 0;
  for (let i = closed.length - 1; i >= 0 && (closed[i].closedLeft ?? -1) >= 0; i--) n++;
  return n;
}
