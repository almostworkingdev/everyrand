import { canIAfford } from '../afford';
import type { CycleSummary } from '../money';

const sum: CycleSummary = {
  outTotal: 648800,
  saveTotal: 312000,
  spendingMoney: 489200,
  spent: 176400,
  spentToday: 6000,
  left: 312800,
  daysToCover: 24,
  safeToday: 7283,
};
const ctx = { nextPaidOn: '2026-12-24', nextSpendingMoney: 489200, normalDaily: 16300, today: '2026-12-01' };

test('fits today', () => {
  expect(canIAfford(5000, sum, ctx)).toEqual({ answer: 'yes', leftToday: 2283 });
});

test('fits before payday but lowers the daily amount', () => {
  expect(canIAfford(45000, sum, ctx)).toEqual({ answer: 'yesBut', rateBefore: 13283, rateAfter: 11408 });
});

test('fits after payday', () => {
  expect(canIAfford(342800, sum, ctx)).toMatchObject({ answer: 'no', short: 30000, fitsAfter: '2026-12-24' });
});

test('bigger than a whole pay: set aside daily', () => {
  expect(canIAfford(600000, sum, ctx)).toMatchObject({ answer: 'no', setAsidePerDay: 4000, byDate: '2027-04-30' });
});

test('already overspent', () => {
  expect(canIAfford(1000, { ...sum, left: -5000, spentToday: 0, safeToday: -209 }, ctx)).toMatchObject({ answer: 'no', short: 6000 });
});
