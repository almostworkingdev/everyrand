import { CATEGORIES, DEFAULT_NOTIF_PREFS } from '../types';

test('categories in spec order', () => {
  expect(CATEGORIES).toEqual(['Food', 'Transport', 'Airtime & data', 'Electricity', 'Takeaways', 'Going out', 'Other']);
});

test('notifications all off by default', () => {
  expect(Object.values(DEFAULT_NOTIF_PREFS.on).every((v) => v === false)).toBe(true);
  expect(Object.keys(DEFAULT_NOTIF_PREFS.on)).toHaveLength(11);
  expect(DEFAULT_NOTIF_PREFS.morningTime).toBe('07:00');
  expect(DEFAULT_NOTIF_PREFS.logTime).toBe('20:00');
});
