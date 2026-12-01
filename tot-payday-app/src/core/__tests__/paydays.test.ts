import { scheduledPays, paysPerYear } from '../paydays';
import { addDays, fromKey, toKey, weekday } from '../dates';
import type { PaySettings } from '../types';

const base: PaySettings = {
  usualPay: 1450000,
  freq: 'monthly',
  monthDay: 25,
  weekday: 5,
  anchor: null,
  landTime: '15:00',
  shift: 'before',
};

test('date helpers', () => {
  expect(toKey(fromKey('2026-12-01'))).toBe('2026-12-01');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(weekday('2026-12-25')).toBe(5);
});

test('Christmas payday, before', () => {
  const p = scheduledPays(base, '2026-12-01', '2026-12-31')[0];
  expect(p).toMatchObject({ key: '2026-12-25', paidOn: '2026-12-24', reason: 'Christmas Day' });
  expect(new Date(p.landsAt).getHours()).toBe(15);
  expect(toKey(p.landsAt)).toBe('2026-12-24');
});

test('Christmas payday, after', () => {
  expect(scheduledPays({ ...base, shift: 'after' }, '2026-12-01', '2026-12-31')[0].paidOn).toBe('2026-12-28');
});

test('Christmas payday, same', () => {
  const p = scheduledPays({ ...base, shift: 'same' }, '2026-12-01', '2026-12-31')[0];
  expect(p.paidOn).toBe('2026-12-25');
  expect(p.reason).toBeNull();
});

test('last day of month on a Sunday', () => {
  const p = scheduledPays({ ...base, monthDay: 'last' }, '2027-02-01', '2027-02-28')[0];
  expect(p.paidOn).toBe('2027-02-26');
  expect(p.reason).toBe('a Sunday');
});

test('clamps day 31 to Feb 28', () => {
  expect(scheduledPays({ ...base, monthDay: 31, shift: 'same' }, '2027-02-01', '2027-02-28')[0].key).toBe('2027-02-28');
});

test('weekly Fridays', () => {
  expect(scheduledPays({ ...base, freq: 'weekly', weekday: 5 }, '2026-12-01', '2026-12-31').map((p) => p.paidOn)).toEqual([
    '2026-12-04',
    '2026-12-11',
    '2026-12-18',
    '2026-12-24',
  ]);
});

test('fortnightly from anchor', () => {
  expect(
    scheduledPays({ ...base, freq: 'fortnightly', anchor: '2026-11-27' }, '2026-12-01', '2026-12-31').map((p) => p.paidOn),
  ).toEqual(['2026-12-11', '2026-12-24']);
});

test('keys stay inside the range', () => {
  const keys = scheduledPays(base, '2026-11-26', '2027-01-24').map((p) => p.key);
  expect(keys).toEqual(['2026-12-25']);
});

test('pays per year', () => {
  expect([paysPerYear('monthly'), paysPerYear('fortnightly'), paysPerYear('weekly')]).toEqual([12, 26, 52]);
});
