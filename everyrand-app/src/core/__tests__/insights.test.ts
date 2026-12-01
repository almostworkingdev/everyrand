import { pastPays, whereItWent } from '../insights';
import type { Cycle, Spend } from '../types';

const at = (y: number, mo: number, d: number, h = 0) => new Date(y, mo - 1, d, h).getTime();
const sp = (id: string, amount: number, category: Spend['category'], t: number): Spend => ({ id, amount, category, at: t });

test('where it went: totals per category this pay, biggest first', () => {
  const spends = [
    sp('a', 65000, 'Food', at(2026, 11, 26)),
    sp('b', 14500, 'Takeaways', at(2026, 11, 27)),
    sp('c', 23000, 'Food', at(2026, 11, 30)),
    sp('d', 6000, 'Takeaways', at(2026, 12, 1, 8)),
    sp('old', 99900, 'Going out', at(2026, 11, 20)),
  ];
  expect(whereItWent(spends, at(2026, 11, 25, 15), at(2026, 12, 1, 10))).toEqual([
    { category: 'Food', amount: 88000, share: 88000 / 108500 },
    { category: 'Takeaways', amount: 20500, share: 20500 / 108500 },
  ]);
});

test('where it went: nothing spent', () => {
  expect(whereItWent([], 0, 1)).toEqual([]);
});

test('past pays: closed cycles, newest first', () => {
  const c = (key: string, start: number, left: number | null): Cycle => ({ id: `c-${key}`, payKey: key, start, payIn: 1000, payConfirmed: true, carriedIn: 0, closedLeft: left });
  const list = pastPays([c('2026-09-25', 1, 500), c('2026-11-25', 3, null), c('2026-10-25', 2, -200)]);
  expect(list.map((x) => [x.payKey, x.left, x.ok])).toEqual([
    ['2026-10-25', -200, false],
    ['2026-09-25', 500, true],
  ]);
});
