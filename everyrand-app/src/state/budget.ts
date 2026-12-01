import { create } from 'zustand';

import { catchUp, confirmPay, currentCycle, markLate, startEarly, summaryFor, type Ledger } from '@/core/cycles';
import type { Category, Cents, Goal, GoalMove, NotifPrefs, OutItem, PaySettings, Spend } from '@/core/types';
import { firstCycle, followingPay } from '@/core/cycles';
import * as repo from '@/db/repo';

export interface OnboardingDraft {
  settings: PaySettings;
  notifPrefs: NotifPrefs;
  outItems: OutItem[];
  goal: Goal | null;
}

interface BudgetState {
  ready: boolean;
  loadError: string | null;
  ledger: Ledger | null;
  outPaid: Record<string, string[]>;
  flags: Record<string, string>;
  load(): Promise<void>;
  refresh(): Promise<void>;
  finishOnboarding(d: OnboardingDraft): Promise<void>;
  addSpend(amount: Cents, category: Category): Promise<Spend>;
  deleteSpend(id: string): Promise<void>;
  editSpend(id: string, amount: Cents, category: Category): Promise<void>;
  addExtra(amount: Cents): Promise<void>;
  toggleOutPaid(outId: string): Promise<void>;
  upsertOutItem(item: OutItem): Promise<void>;
  deleteOutItem(id: string): Promise<void>;
  upsertGoal(goal: Goal): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  moveToGoal(goalId: string): Promise<{ before: Cents; after: Cents } | null>;
  undoMove(goalId: string): Promise<void>;
  sweep(goalId: string): Promise<{ before: Cents; after: Cents } | null>;
  gotPaid(amount: Cents): Promise<void>;
  notPaidYet(): Promise<void>;
  saveSettings(s: PaySettings): Promise<void>;
  saveNotifPrefs(p: NotifPrefs): Promise<void>;
  setFlag(name: string, value: string): Promise<void>;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Called after every change; notifications hook in here. */
let afterChange: (l: Ledger, outPaid: Record<string, string[]>) => void = () => {};
export function onBudgetChange(fn: typeof afterChange) {
  afterChange = fn;
}

export const useBudget = create<BudgetState>((set, get) => {
  const L = () => {
    const l = get().ledger;
    if (!l) throw new Error('Set up your pay first.');
    return l;
  };
  const commit = (ledger: Ledger, extra: Partial<BudgetState> = {}) => {
    set({ ledger, ...extra });
    afterChange(ledger, extra.outPaid ?? get().outPaid);
  };
  const saveDoc = (l: Ledger) =>
    l.settingsChangedAt ? repo.saveSettingsDoc(l.settings, l.notifPrefs, l.lateKeys, l.settingsChangedAt) : repo.saveSettingsDoc(l.settings, l.notifPrefs, l.lateKeys);
  const current = () => {
    const c = currentCycle(L().cycles);
    if (!c) throw new Error('No pay cycle yet.');
    return c;
  };
  const savedFor = (l: Ledger, goalId: string) => l.moves.filter((m) => m.goalId === goalId).reduce((a, m) => a + m.amount, 0);

  return {
    ready: false,
    loadError: null,
    ledger: null,
    outPaid: {},
    flags: {},

    async load() {
      try {
        await repo.openDb();
        const loaded = await repo.loadLedger();
        if (!loaded) return set({ ready: true, loadError: null, ledger: null, outPaid: {}, flags: {} });
        set({ ready: true, loadError: null, ...loaded });
        await get().refresh();
      } catch (e) {
        set({ ready: true, loadError: (e as Error).message || 'Unknown error' });
      }
    },

    async refresh() {
      const l = get().ledger;
      if (!l) return;
      const cycles = catchUp(l, Date.now());
      if (cycles.length !== l.cycles.length || cycles.some((c, i) => c !== l.cycles[i])) await repo.saveCycles(cycles);
      commit({ ...l, cycles });
    },

    async finishOnboarding(d) {
      const cycle = firstCycle(d.settings, Date.now(), d.settings.usualPay);
      const ledger: Ledger = {
        settings: d.settings,
        notifPrefs: d.notifPrefs,
        cycles: [cycle],
        spends: [],
        extras: [],
        moves: [],
        outItems: d.outItems,
        goals: d.goal ? [d.goal] : [],
        lateKeys: [],
      };
      await saveDoc(ledger);
      for (const o of d.outItems) await repo.putRow('out_items', o.id, o);
      if (d.goal) await repo.putRow('goals', d.goal.id, d.goal);
      await repo.saveCycles(ledger.cycles);
      commit(ledger, { ready: true });
    },

    async addSpend(amount, category) {
      const s: Spend = { id: uid(), amount, category, at: Date.now() };
      await repo.putRow('spends', s.id, s);
      commit({ ...L(), spends: [...L().spends, s] });
      return s;
    },

    async deleteSpend(id) {
      await repo.deleteRow('spends', id);
      commit({ ...L(), spends: L().spends.filter((s) => s.id !== id) });
    },

    async editSpend(id, amount, category) {
      const cur = L().spends.find((x) => x.id === id);
      if (!cur) return;
      const s: Spend = { ...cur, amount, category };
      await repo.putRow('spends', id, s);
      commit({ ...L(), spends: L().spends.map((x) => (x.id === id ? s : x)) });
    },

    async addExtra(amount) {
      const e = { id: uid(), cycleId: current().id, amount, at: Date.now() };
      await repo.putRow('extras', e.id, e);
      commit({ ...L(), extras: [...L().extras, e] });
    },

    async toggleOutPaid(outId) {
      const c = current();
      const ids = get().outPaid[c.id] ?? [];
      const next = ids.includes(outId) ? ids.filter((x) => x !== outId) : [...ids, outId];
      await repo.saveOutPaid(c.id, next);
      commit(L(), { outPaid: { ...get().outPaid, [c.id]: next } });
    },

    async upsertOutItem(item) {
      await repo.putRow('out_items', item.id, item);
      const rest = L().outItems.filter((o) => o.id !== item.id);
      commit({ ...L(), outItems: [...rest, item] });
    },

    async deleteOutItem(id) {
      await repo.deleteRow('out_items', id);
      commit({ ...L(), outItems: L().outItems.filter((o) => o.id !== id) });
    },

    async upsertGoal(goal) {
      await repo.putRow('goals', goal.id, goal);
      const rest = L().goals.filter((g) => g.id !== goal.id);
      commit({ ...L(), goals: [...rest, goal] });
    },

    async deleteGoal(id) {
      // Moves are kept: that money already left the account.
      await repo.deleteRow('goals', id);
      commit({ ...L(), goals: L().goals.filter((g) => g.id !== id) });
    },

    async moveToGoal(goalId) {
      const l = L();
      const c = current();
      const row = summaryFor(l, c, Date.now(), null).plans.find((p) => p.goal.id === goalId);
      if (!row || row.plan <= 0 || row.moved !== null) return null;
      const before = savedFor(l, goalId);
      const m: GoalMove = { id: uid(), goalId, cycleId: c.id, amount: row.plan, kind: 'plan', at: Date.now() };
      await repo.putRow('moves', m.id, m);
      commit({ ...l, moves: [...l.moves, m] });
      return { before, after: before + m.amount };
    },

    async undoMove(goalId) {
      const c = current();
      const gone = L().moves.filter((m) => m.goalId === goalId && m.cycleId === c.id && m.kind === 'plan');
      for (const m of gone) await repo.deleteRow('moves', m.id);
      commit({ ...L(), moves: L().moves.filter((m) => !gone.includes(m)) });
    },

    async sweep(goalId) {
      const l = L();
      const c = current();
      const left = summaryFor(l, c, Date.now(), null).summary.left;
      if (left <= 0) return null;
      const before = savedFor(l, goalId);
      const m: GoalMove = { id: uid(), goalId, cycleId: c.id, amount: left, kind: 'sweep', at: Date.now() };
      await repo.putRow('moves', m.id, m);
      commit({ ...l, moves: [...l.moves, m] });
      return { before, after: before + left };
    },

    async gotPaid(amount) {
      const l = L();
      const c = current();
      let cycles;
      let lateKeys = l.lateKeys;
      const nx = followingPay(l, c);
      const waitingOnLatePay = !!nx && l.lateKeys.includes(nx.key);
      if (!c.payConfirmed && !waitingOnLatePay) {
        cycles = confirmPay(l.cycles, c.id, amount);
      } else {
        cycles = startEarly(l, l.cycles, Date.now(), amount);
        if (nx) lateKeys = lateKeys.filter((k) => k !== nx.key);
      }
      const next = { ...l, cycles, lateKeys };
      await repo.saveCycles(cycles);
      await saveDoc(next);
      commit(next);
    },

    async notPaidYet() {
      const l = L();
      const undone = currentCycle(l.cycles);
      const { cycles, lateKeys } = markLate(l, l.cycles);
      const reopened = currentCycle(cycles);
      // Extra money and goal moves recorded in the undone pay belong to the reopened one now.
      const moveTo = <T extends { cycleId: string }>(xs: T[]) => xs.map((x) => (undone && reopened && x.cycleId === undone.id ? { ...x, cycleId: reopened.id } : x));
      const extras = moveTo(l.extras);
      const moves = moveTo(l.moves);
      for (const e of extras.filter((x, i) => x !== l.extras[i])) await repo.putRow('extras', e.id, e);
      for (const m of moves.filter((x, i) => x !== l.moves[i])) await repo.putRow('moves', m.id, m);
      const next = { ...l, cycles, lateKeys, extras, moves };
      await repo.saveCycles(cycles);
      await saveDoc(next);
      commit(next);
    },

    async saveSettings(s) {
      const next = { ...L(), settings: s, settingsChangedAt: Date.now() };
      await saveDoc(next);
      commit(next);
      await get().refresh();
    },

    async saveNotifPrefs(p) {
      const next = { ...L(), notifPrefs: p };
      await saveDoc(next);
      commit(next);
    },

    async setFlag(name, value) {
      await repo.setFlag(name, value);
      set({ flags: { ...get().flags, [name]: value } });
    },
  };
});
