import type { Ledger } from '@/core/cycles';
import { DEFAULT_NOTIF_PREFS, type NotifKind, type NotifPrefs } from '@/core/types';
import { milestoneFor, planNotifications } from '../plan';

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const allOn: NotifPrefs = { ...DEFAULT_NOTIF_PREFS, on: Object.fromEntries(Object.keys(DEFAULT_NOTIF_PREFS.on).map((k) => [k, true])) as NotifPrefs['on'] };

const l: Ledger = {
  settings: { usualPay: 1450000, freq: 'monthly', monthDay: 25, weekday: 5, anchor: null, landTime: '15:00', shift: 'before' },
  notifPrefs: allOn,
  cycles: [{ id: 'c-2026-11-25', payKey: '2026-11-25', start: at(2026, 11, 25, 15), payIn: 1450000, payConfirmed: true, carriedIn: 0, closedLeft: null }],
  spends: [],
  extras: [],
  moves: [],
  outItems: [
    { id: 'fun', name: 'Funeral cover', amount: 18900, schedule: { kind: 'monthly', day: 1 }, auto: true },
    { id: 'board', name: 'Board', amount: 350000, schedule: { kind: 'everyPay' }, auto: false },
  ],
  goals: [{ id: 'dec', name: 'December holiday', target: 400000, by: '2026-12-15' }],
  lateKeys: [],
};

const times = (kind: NotifKind, list: { kind: NotifKind; at: number }[]) => list.filter((n) => n.kind === kind).map((n) => n.at);

test('early in the pay: nudges, heads-up and daily ones', () => {
  const p = planNotifications(l, {}, at(2026, 11, 26, 10));
  expect(times('unpaidNudge', p)).toEqual([at(2026, 11, 27, 18)]);
  expect(times('savingsNotDone', p)).toEqual([at(2026, 11, 28, 18)]);
  expect(times('debitHeadsUp', p)).toEqual([at(2026, 11, 30, 18)]);
  expect(times('morning', p)).toHaveLength(14);
  expect(times('logReminder', p)).toHaveLength(14);
  expect(times('halfway', p)).toEqual([]);
  expect(p.find((n) => n.kind === 'debitHeadsUp')?.body).toBe('Funeral cover R189 comes off tomorrow.');
  expect(p.find((n) => n.kind === 'unpaidNudge')?.body).toBe("Board isn't marked paid yet.");
});

test('halfway check in the middle of the pay', () => {
  expect(times('halfway', planNotifications(l, {}, at(2026, 12, 1, 10)))).toEqual([at(2026, 12, 10, 12)]);
});

test('payday ones near payday', () => {
  const p = planNotifications(l, {}, at(2026, 12, 20, 10));
  expect(times('countdown', p)).toEqual([at(2026, 12, 21, 7)]);
  expect(times('sweep', p)).toEqual([at(2026, 12, 23, 18)]);
  expect(times('checkIn', p)).toEqual([at(2026, 12, 24, 15)]);
  expect(times('saveFirst', p)).toEqual([at(2026, 12, 24, 16)]);
});

test('all off plans nothing', () => {
  expect(planNotifications({ ...l, notifPrefs: DEFAULT_NOTIF_PREFS }, {}, at(2026, 11, 26, 10))).toEqual([]);
});

test('paid bill gets no nudge', () => {
  expect(times('unpaidNudge', planNotifications(l, { 'c-2026-11-25': ['board'] }, at(2026, 11, 26, 10)))).toEqual([]);
});

test('milestones', () => {
  const g = { id: 'g', name: 'December holiday', target: 400000, by: '2026-12-15' };
  expect(milestoneFor(g, 190000, 210000)).toBe('December holiday is halfway there.');
  expect(milestoneFor(g, 390000, 400000)).toBe('December holiday is reached.');
  expect(milestoneFor(g, 100000, 150000)).toBeNull();
});
