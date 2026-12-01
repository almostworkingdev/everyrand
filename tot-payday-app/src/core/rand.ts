import type { Cents } from './types';

/** Whole rand, thousands split by a non-breaking space: R14 500, −R120. */
export function formatRand(c: Cents): string {
  const rand = Math.round(Math.abs(c) / 100);
  const digits = String(rand).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (c < 0 && rand !== 0 ? '−' : '') + 'R' + digits;
}

/** Parses what people type ("12,50", "R1 200", " 99 ") into cents. Null if empty, not a number, or not above zero. */
export function parseRand(input: string): Cents | null {
  const cleaned = input.replace(/[R\s ]/gi, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const cents = Math.round(parseFloat(cleaned) * 100);
  return cents > 0 ? cents : null;
}
