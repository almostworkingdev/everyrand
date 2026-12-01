// Shared data types. Money is always whole cents; dates are YYYY-MM-DD keys or epoch ms.

export type Cents = number;
export type DateKey = string; // YYYY-MM-DD, local time

export type Freq = 'monthly' | 'fortnightly' | 'weekly';
export type Shift = 'before' | 'after' | 'same';

export type Category =
  | 'Food'
  | 'Transport'
  | 'Airtime & data'
  | 'Electricity'
  | 'Takeaways'
  | 'Going out'
  | 'Other';

export const CATEGORIES: Category[] = [
  'Food',
  'Transport',
  'Airtime & data',
  'Electricity',
  'Takeaways',
  'Going out',
  'Other',
];

export interface PaySettings {
  usualPay: Cents;
  freq: Freq;
  monthDay: number | 'last'; // monthly only
  weekday: number; // 0 = Sunday; weekly and fortnightly
  anchor: DateKey | null; // fortnightly: a recent payday
  landTime: string; // HH:MM
  shift: Shift;
}

export type OutSchedule = { kind: 'everyPay' } | { kind: 'monthly'; day: number };

export interface OutItem {
  id: string;
  name: string;
  amount: Cents;
  schedule: OutSchedule;
  auto: boolean; // debit order
}

export interface Goal {
  id: string;
  name: string;
  target: Cents;
  by: DateKey;
}

export interface GoalMove {
  id: string;
  goalId: string;
  cycleId: string;
  amount: Cents;
  kind: 'plan' | 'sweep';
  at: number;
}

export interface Spend {
  id: string;
  amount: Cents;
  category: Category;
  at: number;
}

export interface ExtraIn {
  id: string;
  cycleId: string;
  amount: Cents;
  at: number;
}

export interface Cycle {
  id: string;
  payKey: DateKey; // the scheduled (unadjusted) payday this cycle belongs to
  start: number;
  payIn: Cents;
  payConfirmed: boolean;
  carriedIn: Cents;
  closedLeft: Cents | null; // set when the cycle closes, never recalculated
}

export type NotifKind =
  | 'checkIn'
  | 'saveFirst'
  | 'countdown'
  | 'halfway'
  | 'sweep'
  | 'savingsNotDone'
  | 'milestones'
  | 'morning'
  | 'logReminder'
  | 'debitHeadsUp'
  | 'unpaidNudge';

export interface NotifPrefs {
  on: Record<NotifKind, boolean>;
  morningTime: string;
  logTime: string;
}

export const DEFAULT_NOTIF_PREFS: NotifPrefs = {
  on: {
    checkIn: false,
    saveFirst: false,
    countdown: false,
    halfway: false,
    sweep: false,
    savingsNotDone: false,
    milestones: false,
    morning: false,
    logReminder: false,
    debitHeadsUp: false,
    unpaidNudge: false,
  },
  morningTime: '07:00',
  logTime: '20:00',
};
