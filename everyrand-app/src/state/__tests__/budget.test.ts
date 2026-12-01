import * as repo from '@/db/repo';
import { DEFAULT_NOTIF_PREFS, type PaySettings } from '@/core/types';
import { useBudget, type OnboardingDraft } from '../budget';
import { todayView } from '../view';

jest.mock('@/db/repo');
const mocked = jest.mocked(repo);

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const settings: PaySettings = { usualPay: 1450000, freq: 'monthly', monthDay: 25, weekday: 5, anchor: null, landTime: '15:00', shift: 'before' };
const draft: OnboardingDraft = {
  settings,
  notifPrefs: DEFAULT_NOTIF_PREFS,
  outItems: [{ id: 'board', name: 'Board', amount: 350000, schedule: { kind: 'everyPay' }, auto: false }],
  goal: { id: 'dec', name: 'December holiday', target: 400000, by: '2026-12-15' },
};

beforeEach(async () => {
  jest.useFakeTimers({ now: at(2026, 12, 1, 10) });
  jest.clearAllMocks();
  useBudget.setState({ ready: false, ledger: null, outPaid: {}, flags: {} });
  await useBudget.getState().finishOnboarding(draft);
});
afterEach(() => jest.useRealTimers());

test('onboarding saves settings and opens the current pay cycle', () => {
  const l = useBudget.getState().ledger!;
  expect(l.cycles).toHaveLength(1);
  expect(l.cycles[0]).toMatchObject({ payKey: '2026-11-25', payIn: 1450000, payConfirmed: true });
  expect(mocked.saveSettingsDoc).toHaveBeenCalledWith(settings, DEFAULT_NOTIF_PREFS, []);
  expect(mocked.putRow).toHaveBeenCalledWith('out_items', 'board', draft.outItems[0]);
  expect(mocked.saveCycles).toHaveBeenCalled();
});

test('addSpend adds to ledger and saves it', async () => {
  const s = await useBudget.getState().addSpend(6000, 'Takeaways');
  expect(useBudget.getState().ledger!.spends).toContainEqual(s);
  expect(mocked.putRow).toHaveBeenCalledWith('spends', s.id, s);
});

test('moveToGoal adds the plan amount and undoMove removes it', async () => {
  await useBudget.getState().moveToGoal('dec');
  const moves = useBudget.getState().ledger!.moves;
  expect(moves).toHaveLength(1);
  expect(moves[0]).toMatchObject({ goalId: 'dec', amount: 400000, kind: 'plan', cycleId: 'c-2026-11-25' });
  await useBudget.getState().undoMove('dec');
  expect(useBudget.getState().ledger!.moves).toHaveLength(0);
  expect(mocked.deleteRow).toHaveBeenCalledWith('moves', moves[0].id);
});

test('refresh past land time opens the next cycle', async () => {
  jest.setSystemTime(at(2026, 12, 24, 15, 30));
  await useBudget.getState().refresh();
  const cycles = useBudget.getState().ledger!.cycles;
  expect(cycles.map((c) => c.payKey)).toEqual(['2026-11-25', '2026-12-25']);
  expect(mocked.saveCycles).toHaveBeenLastCalledWith(cycles);
});

test('gotPaid confirms an auto-opened pay with the real amount', async () => {
  jest.setSystemTime(at(2026, 12, 24, 15, 30));
  await useBudget.getState().refresh();
  await useBudget.getState().gotPaid(1500000);
  expect(useBudget.getState().ledger!.cycles[1]).toMatchObject({ payIn: 1500000, payConfirmed: true });
});

test('gotPaid early opens the next pay now', async () => {
  jest.setSystemTime(at(2026, 12, 22, 9));
  await useBudget.getState().gotPaid(1450000);
  expect(useBudget.getState().ledger!.cycles[1]).toMatchObject({ payKey: '2026-12-25', start: at(2026, 12, 22, 9) });
});

test('today view numbers', () => {
  const s = useBudget.getState();
  const v = todayView(s.ledger!, s.outPaid, at(2026, 12, 1, 10))!;
  expect(v.next?.paidOn).toBe('2026-12-24');
  expect(v.summary.spendingMoney).toBe(1450000 - 350000);
  expect(v.plans[0]).toMatchObject({ plan: 400000, moved: null });
  expect(v.late).toBe(false);
});

test('late pay on an unconfirmed pay can still be marked paid', async () => {
  jest.setSystemTime(at(2026, 12, 24, 15, 30));
  await useBudget.getState().refresh(); // Dec pay opens, never confirmed
  jest.setSystemTime(at(2027, 1, 25, 15, 30));
  await useBudget.getState().refresh(); // Jan pay opens
  await useBudget.getState().notPaidYet(); // back to the unconfirmed Dec pay
  jest.setSystemTime(at(2027, 1, 27, 9));
  await useBudget.getState().gotPaid(1400000);
  const l = useBudget.getState().ledger!;
  expect(l.lateKeys).toEqual([]);
  expect(l.cycles[l.cycles.length - 1]).toMatchObject({ payKey: '2027-01-25', payIn: 1400000, payConfirmed: true });
  expect(todayView(l, {}, at(2027, 1, 27, 9))!.late).toBe(false);
});

test('changing settings records when, so no pay is back-dated', async () => {
  await useBudget.getState().saveSettings({ ...settings, freq: 'weekly', weekday: 5 });
  expect(useBudget.getState().ledger!.cycles).toHaveLength(1);
});

test('a failed load still finishes with an error message', async () => {
  mocked.openDb.mockRejectedValueOnce(new Error('disk full'));
  useBudget.setState({ ready: false, ledger: null });
  await useBudget.getState().load();
  expect(useBudget.getState().ready).toBe(true);
  expect(useBudget.getState().loadError).toMatch(/disk full/);
});

test('editSpend changes amount and category', async () => {
  const s = await useBudget.getState().addSpend(6000, 'Takeaways');
  await useBudget.getState().editSpend(s.id, 7500, 'Food');
  expect(useBudget.getState().ledger!.spends.find((x) => x.id === s.id)).toMatchObject({ amount: 7500, category: 'Food', at: s.at });
  expect(mocked.putRow).toHaveBeenLastCalledWith('spends', s.id, expect.objectContaining({ amount: 7500, category: 'Food' }));
});

test('deleting a goal keeps money already moved this pay out of spending', async () => {
  await useBudget.getState().moveToGoal('dec');
  const before = todayView(useBudget.getState().ledger!, {}, Date.now())!.summary.spendingMoney;
  await useBudget.getState().deleteGoal('dec');
  expect(todayView(useBudget.getState().ledger!, {}, Date.now())!.summary.spendingMoney).toBe(before);
});

test('extra money added before "Not paid yet?" stays visible', async () => {
  jest.setSystemTime(at(2026, 12, 24, 15, 30));
  await useBudget.getState().refresh();
  await useBudget.getState().addExtra(50000);
  await useBudget.getState().notPaidYet();
  const l = useBudget.getState().ledger!;
  const v = todayView(l, {}, Date.now())!;
  expect(v.cycle.payKey).toBe('2026-11-25');
  expect(l.extras.every((e) => e.cycleId === v.cycle.id)).toBe(true);
});

test('savings come off spending money only when moved (Done)', async () => {
  const before = todayView(useBudget.getState().ledger!, {}, Date.now())!.summary;
  expect(before.spendingMoney).toBe(1450000 - 350000);
  await useBudget.getState().moveToGoal('dec');
  const after = todayView(useBudget.getState().ledger!, {}, Date.now())!.summary;
  expect(after.spendingMoney).toBe(1450000 - 350000 - 400000);
  expect(after.left).toBe(before.left - 400000);
});
