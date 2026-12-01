import { formatRand, parseRand } from '../rand';

test('formatRand shows whole rand with NBSP thousands', () => {
  expect(formatRand(1450000)).toBe('R14 500');
  expect(formatRand(7283)).toBe('R73');
  expect(formatRand(-12000)).toBe('−R120');
  expect(formatRand(0)).toBe('R0');
});

test('parseRand accepts SA-style input', () => {
  expect(parseRand('12,50')).toBe(1250);
  expect(parseRand('R1 200')).toBe(120000);
  expect(parseRand(' 99 ')).toBe(9900);
  expect(parseRand('12.5')).toBe(1250);
});

test('parseRand rejects empty, zero, text and negatives', () => {
  for (const bad of ['', '0', 'abc', '-5']) expect(parseRand(bad)).toBeNull();
});
