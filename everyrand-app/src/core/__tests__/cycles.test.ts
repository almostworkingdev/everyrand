import { catchUp, confirmPay, currentCycle, firstCycle, markLate, nextPay, payAfter, startEarly, streak, summaryFor, type Ledger } from '../cycles';
import { daysBetween } from '../dates';
import { DEFAULT_NOTIF_PREFS, type Cycle } from '../types';

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

function ledger(cycles: Cycle[], extra: Partial<Ledger> = {}): Ledger {
  return {
    settings: { usualPay: 0, freq: 'monthly', monthDay: 25, weekday: 5, anchor: null, landTime: '15:00', shift: 'before' },
    notifPrefs: DEFAULT_NOTIF_PREFS,
    cycles,
    spends: [],
    extras: [],
    moves: [],
    outItems: [],
    goals: [],
    lateKeys: [],
    ...extra,
  };
}

const nov: Cycle = { id: 'c-2026-11-25', payKey: '2026-11-25', start: at(2026, 11, 25, 15), payIn: 23000, payConfirmed: true, carriedIn: 0, closedLeft: null };

test('first cycle is the last pay that already landed', () => {
  const c = firstCycle(ledger([]).settings, at(2026, 12, 1, 10), 1450000);
  expect(c).toMatchObject({ payKey: '2026-11-25', start: at(2026, 11, 25, 15), payIn: 1450000, payConfirmed: true, carriedIn: 0, closedLeft: null });
});

test('opens cycle at land time', () => {
  expect(catchUp(ledger([nov]), at(2026, 12, 24, 14, 59))).toHaveLength(1);
  const after = catchUp(ledger([nov]), at(2026, 12, 24, 15));
  expect(after).toHaveLength(2);
  expect(after[1]).toMatchObject({ payKey: '2026-12-25', start: at(2026, 12, 24, 15), payConfirmed: false });
  expect(after[0].closedLeft).not.toBeNull();
});

test('carries leftover', () => {
  const after = catchUp(ledger([nov]), at(2026, 12, 24, 16));
  expect(after[0].closedLeft).toBe(23000);
  expect(after[1].carriedIn).toBe(23000);
});

test('carries overspend', () => {
  const l = ledger([{ ...nov, payIn: 0 }], { spends: [{ id: 's', amount: 5000, category: 'Food', at: at(2026, 12, 1, 9) }] });
  expect(catchUp(l, at(2026, 12, 24, 16))[1].carriedIn).toBe(-5000);
});

test('catches up three missed cycles', () => {
  const sep: Cycle = { ...nov, id: 'c-2026-09-25', payKey: '2026-09-25', start: at(2026, 9, 25, 15), payIn: 1000 };
  const after = catchUp(ledger([sep]), at(2026, 12, 26, 10));
  expect(after.map((c) => c.payKey)).toEqual(['2026-09-25', '2026-10-25', '2026-11-25', '2026-12-25']);
  for (let i = 1; i < after.length; i++) expect(after[i].carriedIn).toBe(after[i - 1].closedLeft);
  expect(after[1].start).toBe(at(2026, 10, 23, 15)); // 25 Oct 2026 is a Sunday
  expect(after[3].closedLeft).toBeNull();
});

test('early pay does not open a second cycle', () => {
  const early = startEarly(ledger([nov]), [nov], at(2026, 12, 22, 9), 1450000);
  expect(early).toHaveLength(2);
  expect(early[1]).toMatchObject({ payKey: '2026-12-25', start: at(2026, 12, 22, 9), payIn: 1450000, payConfirmed: true });
  const later = catchUp(ledger(early), at(2026, 12, 24, 16));
  expect(later).toHaveLength(2);
  expect(nextPay(ledger(later), later, at(2026, 12, 24, 16))?.key).toBe('2027-01-25');
});

test('late pay keeps the old cycle open until confirmed', () => {
  const opened = catchUp(ledger([nov]), at(2026, 12, 24, 16));
  const { cycles, lateKeys } = markLate(ledger(opened), opened);
  expect(lateKeys).toEqual(['2026-12-25']);
  expect(currentCycle(cycles)?.payKey).toBe('2026-11-25');
  expect(currentCycle(cycles)?.closedLeft).toBeNull();
  const l = ledger(cycles, { lateKeys });
  expect(nextPay(l, cycles, at(2026, 12, 26, 9))).toBeNull();
  expect(catchUp(l, at(2026, 12, 26, 9))).toHaveLength(1);
  const paid = startEarly(l, cycles, at(2026, 12, 28, 8), 1400000);
  expect(paid[1]).toMatchObject({ payKey: '2026-12-25', start: at(2026, 12, 28, 8), payIn: 1400000 });
});

test('confirm pay sets the amount', () => {
  const opened = catchUp(ledger([nov]), at(2026, 12, 24, 16));
  const done = confirmPay(opened, opened[1].id, 1500000);
  expect(done[1]).toMatchObject({ payIn: 1500000, payConfirmed: true });
});

test('summaryFor uses the goal plan for the cycle', () => {
  const l = ledger([{ ...nov, payIn: 1450000 }], {
    goals: [{ id: 'g', name: 'December', target: 400000, by: '2026-12-15' }],
    moves: [{ id: 'm', goalId: 'g', cycleId: 'c-2026-10-25', amount: 310000, kind: 'plan', at: at(2026, 10, 26) }],
  });
  const r = summaryFor(l, l.cycles[0], at(2026, 12, 1, 10), at(2026, 12, 24, 15));
  expect(r.plans[0]).toMatchObject({ plan: 90000, paysLeft: 1, moved: null });
  expect(r.summary.spendingMoney).toBe(1450000); // not moved yet, so not taken off
});

test('streak', () => {
  const closed = [100, -1, 50, 0].map((v, i) => ({ ...nov, id: String(i), closedLeft: v }));
  expect(streak([...closed, { ...nov, id: 'open' }])).toBe(2);
});

test('settings change mid-cycle does not back-date a pay', () => {
  const l = ledger([nov], { settingsChangedAt: at(2026, 12, 1, 10) });
  const weekly = { ...l, settings: { ...l.settings, freq: 'weekly' as const, weekday: 5 } };
  expect(catchUp(weekly, at(2026, 12, 1, 10, 5))).toHaveLength(1);
  expect(nextPay(weekly, weekly.cycles, at(2026, 12, 1, 10, 5))?.paidOn).toBe('2026-12-04');
  const day28 = { ...l, settings: { ...l.settings, monthDay: 28 } };
  expect(catchUp(day28, at(2026, 12, 1, 10, 5))).toHaveLength(1);
  expect(nextPay(day28, day28.cycles, at(2026, 12, 1, 10, 5))?.key).toBe('2026-12-28');
});

test('fortnightly with no anchor still steps 14 days', () => {
  const l = ledger([], {});
  const s = { ...l.settings, freq: 'fortnightly' as const, weekday: 5, anchor: null };
  const a = payAfter(s, '2026-11-27')!;
  const b = payAfter(s, a.key)!;
  expect(daysBetween(a.key, b.key)).toBe(14);
});

test('goal money not marked as moved is not lost when the pay closes', () => {
  const l = ledger([{ ...nov, payIn: 1000000 }], { goals: [{ id: 'g', name: 'Goal', target: 400000, by: '2027-06-30' }] });
  const after = catchUp(l, at(2026, 12, 24, 16));
  expect(after[0].closedLeft).toBe(1000000);
});

test('savings taken off is what was actually moved', () => {
  const l = ledger([{ ...nov, payIn: 1000000 }], {
    goals: [{ id: 'g', name: 'Goal', target: 400000, by: '2027-06-30' }],
    moves: [{ id: 'm', goalId: 'g', cycleId: nov.id, amount: 25000, kind: 'plan', at: at(2026, 11, 26) }],
  });
  expect(summaryFor(l, l.cycles[0], at(2026, 12, 1), null).summary.saveTotal).toBe(25000);
});
