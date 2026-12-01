import { goalPlan, perPay, summarise, type CycleInput } from '../money';
import type { OutItem, PaySettings } from '../types';

const s: PaySettings = { usualPay: 1450000, freq: 'monthly', monthDay: 25, weekday: 5, anchor: null, landTime: '15:00', shift: 'before' };
const rent: OutItem = { id: 'r', name: 'Rent', amount: 400000, schedule: { kind: 'monthly', day: 1 }, auto: false };
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

test('monthly rent split for weekly pay', () => {
  expect(perPay(rent, 'weekly')).toBe(92308);
});

test('monthly item with monthly pay is full', () => {
  expect(perPay(rent, 'monthly')).toBe(400000);
});

test('every-pay item is full', () => {
  expect(perPay({ ...rent, schedule: { kind: 'everyPay' } }, 'weekly')).toBe(400000);
});

test('goal plan rounds up to R10', () => {
  expect(goalPlan({ id: 'd', name: 'December', target: 400000, by: '2026-12-15' }, 310000, '2026-11-25', s)).toEqual({ plan: 90000, paysLeft: 1 });
  expect(goalPlan({ id: 's', name: 'School', target: 150000, by: '2027-01-10' }, 0, '2026-11-25', s)).toEqual({ plan: 75000, paysLeft: 2 });
});

test('goal past due', () => {
  expect(goalPlan({ id: 'x', name: 'x', target: 100000, by: '2026-10-01' }, 40000, '2026-11-25', s).plan).toBe(60000);
});

test('goal reached', () => {
  expect(goalPlan({ id: 'x', name: 'x', target: 100000, by: '2027-01-01' }, 120000, '2026-11-25', s).plan).toBe(0);
});

const baseInput: CycleInput = {
  payIn: 1450000,
  extraIn: 0,
  carriedIn: 0,
  outItems: [{ id: 'o', name: 'Out first', amount: 648800, schedule: { kind: 'everyPay' }, auto: false }],
  plans: [312000],
  spends: [
    { id: 'a', amount: 170400, category: 'Food', at: at(2026, 11, 28, 12) },
    { id: 'b', amount: 6000, category: 'Takeaways', at: at(2026, 12, 1, 8) },
  ],
  sweeps: 0,
  cycleStart: at(2026, 11, 25, 15),
  nextLandsAt: at(2026, 12, 24, 15),
  now: at(2026, 12, 1, 10),
  freq: 'monthly',
};

test('safe to spend matches demo', () => {
  expect(summarise(baseInput)).toEqual({
    outTotal: 648800,
    saveTotal: 312000,
    spendingMoney: 489200,
    spent: 176400,
    spentToday: 6000,
    left: 312800,
    daysToCover: 24,
    safeToday: 7283,
  });
});

test('pay late covers one day', () => {
  expect(summarise({ ...baseInput, nextLandsAt: null }).daysToCover).toBe(1);
});

test('carry-over changes spending money', () => {
  expect(summarise({ ...baseInput, carriedIn: -5000 }).spendingMoney).toBe(484200);
});

test('spend before cycle start ignored', () => {
  const spends = [...baseInput.spends, { id: 'c', amount: 9999, category: 'Food' as const, at: at(2026, 11, 25, 14) }];
  expect(summarise({ ...baseInput, spends }).spent).toBe(176400);
});
