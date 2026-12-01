import { holidayName, isWorkday } from '../holidays';

test('fixed and Easter holidays', () => {
  expect(holidayName('2026-12-25')).toBe('Christmas Day');
  expect(holidayName('2026-04-03')).toBe('Good Friday');
  expect(holidayName('2026-04-06')).toBe('Family Day');
  expect(holidayName('2027-03-26')).toBe('Good Friday');
  expect(holidayName('2027-03-29')).toBe('Family Day');
});

test('Sunday holiday moves to Monday', () => {
  expect(holidayName('2026-08-10')).toMatch(/National Women's Day/);
});

test('Saturday holiday does not move', () => {
  expect(isWorkday('2026-12-28')).toBe(true); // Day of Goodwill was Sat 26 Dec
});

test('weekends are not workdays', () => {
  expect(isWorkday('2026-12-05')).toBe(false);
  expect(isWorkday('2026-12-06')).toBe(false);
  expect(isWorkday('2026-12-07')).toBe(true);
});
