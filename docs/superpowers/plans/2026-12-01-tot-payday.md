# Tot Payday Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline Android budget app for South Africans that runs payday to payday and shows one "safe to spend today" number.

**Architecture:** All money and date rules live in pure TypeScript under `src/core/` with Jest tests and no React Native imports. SQLite (`expo-sqlite`) stores data through a thin repo in `src/db/`. A zustand store in `src/state/` loads the repo, runs cycle catch-up, and gives screens derived numbers. Screens are Expo Router routes.

**Tech Stack:** Expo SDK (latest stable at start), TypeScript strict, Expo Router, expo-sqlite, zustand, expo-notifications, expo-file-system + expo-sharing + expo-document-picker (backup), @expo-google-fonts (Bricolage Grotesque, Instrument Sans), Jest via jest-expo, @testing-library/react-native.

**Spec:** `docs/2026-12-01-tot-payday-design.md` (approved). Web demo of the same logic: `tot-payday.html`.

## Global Constraints

- App lives in `tot-payday-app/`. All paths below are relative to it unless they start with `docs/`.
- Money is stored as integer cents (`type Cents = number`). Display is whole rand: `R14 500`, thousands separated by a non-breaking space, negatives as `−R120` (U+2212).
- All date math uses the phone's local time. Tests run with `TZ=Africa/Johannesburg`.
- Dates passed between modules as `YYYY-MM-DD` strings (`DateKey`) or epoch ms (`number`). No `Date` objects stored.
- No network calls anywhere. Release build blocks `android.permission.INTERNET`.
- No analytics, no ads, no accounts, no sample data in the real app.
- Copy is plain, sentence case, never shaming. "safe to spend today", "Money that goes out first", "Got paid early", "Not paid yet?", "Done, I moved it", "Extra money in".
- Categories, in this order: Food, Transport, Airtime & data, Electricity, Takeaways, Going out, Other.

## Review Focus

1. **Pay day 29–31 in a short month** → pays on that month's last day, then the weekend/holiday rule applies. (Task 3 test `clamps day 31 to Feb 28`.)
2. **App not opened for two or more pay cycles** → every missed cycle closes in order with correct carry-over and streak. (Task 5 test `catches up three missed cycles`.)
3. **Amount typed as `12,50`, `R1 200`, ` 99 `** → parses to 1250, 120000, 9900 cents; empty, `0`, `abc` rejected. (Task 2 test `parseRand`.)
4. **Goal date already passed, or goal already reached** → plan is the whole remainder or 0; never divides by zero. (Task 4 test `goal past due` / `goal reached`.)
5. **"Got paid early" then the scheduled pay time arrives** → no second cycle opens; the next payday is the following one. (Task 5 test `early pay does not open a second cycle`.)

---

### Task 1: Project setup and core types

**Files:**
- Create: `tot-payday-app/` via `npx create-expo-app@latest tot-payday-app`, then `npm run reset-project` and delete the `app-example/` folder it makes
- Create: `src/core/types.ts`
- Modify: `package.json` (test script), `tsconfig.json` (strict)
- Test: `src/core/__tests__/smoke.test.ts`

**Interfaces:**
- Produces (`src/core/types.ts`):
```ts
export type Cents = number;
export type DateKey = string; // YYYY-MM-DD
export type Freq = 'monthly' | 'fortnightly' | 'weekly';
export type Shift = 'before' | 'after' | 'same';
export type Category = 'Food'|'Transport'|'Airtime & data'|'Electricity'|'Takeaways'|'Going out'|'Other';
export const CATEGORIES: Category[];
export interface PaySettings { usualPay: Cents; freq: Freq; monthDay: number | 'last'; weekday: number; anchor: DateKey | null; landTime: string; shift: Shift }
export type OutSchedule = { kind: 'everyPay' } | { kind: 'monthly'; day: number };
export interface OutItem { id: string; name: string; amount: Cents; schedule: OutSchedule; auto: boolean }
export interface Goal { id: string; name: string; target: Cents; by: DateKey }
export interface GoalMove { id: string; goalId: string; cycleId: string; amount: Cents; kind: 'plan' | 'sweep'; at: number }
export interface Spend { id: string; amount: Cents; category: Category; at: number }
export interface ExtraIn { id: string; cycleId: string; amount: Cents; at: number }
export interface Cycle { id: string; payKey: DateKey; start: number; payIn: Cents; payConfirmed: boolean; carriedIn: Cents; closedLeft: Cents | null }
export type NotifKind = 'checkIn'|'saveFirst'|'countdown'|'halfway'|'sweep'|'savingsNotDone'|'milestones'|'morning'|'logReminder'|'debitHeadsUp'|'unpaidNudge';
export interface NotifPrefs { on: Record<NotifKind, boolean>; morningTime: string; logTime: string } // default: all false, '07:00', '20:00'
export const DEFAULT_NOTIF_PREFS: NotifPrefs;
```

- [ ] **Step 1:** Run `npx create-expo-app@latest tot-payday-app`, `cd tot-payday-app`, `npm run reset-project`, remove `app-example/`. Run `git init` in the parent folder if it is not a repo yet.
- [ ] **Step 2:** Install: `npx expo install expo-sqlite expo-notifications expo-file-system expo-sharing expo-document-picker @expo-google-fonts/bricolage-grotesque @expo-google-fonts/instrument-sans expo-font` and `npm i zustand` and `npm i -D jest-expo jest @types/jest @testing-library/react-native`. If a font package does not exist, put the TTFs from Google Fonts in `assets/fonts/` and load with `expo-font`.
- [ ] **Step 3:** Set `"test": "TZ=Africa/Johannesburg jest"` and `"jest": { "preset": "jest-expo" }` in `package.json`; `"strict": true` in `tsconfig.json`.
- [ ] **Step 4:** Write `types.ts` as above. Smoke test: `expect(CATEGORIES).toEqual(['Food','Transport','Airtime & data','Electricity','Takeaways','Going out','Other'])`.
- [ ] **Step 5:** `npm test` → PASS. `npx tsc --noEmit` → no errors.
- [ ] **Step 6:** Commit `chore: set up Expo app and core types`.

### Task 2: Rand formatting and parsing

**Files:**
- Create: `src/core/rand.ts`
- Test: `src/core/__tests__/rand.test.ts`

**Interfaces:**
- Produces: `formatRand(c: Cents): string`, `parseRand(input: string): Cents | null`

- [ ] **Step 1: Write failing tests**
```ts
test('formatRand', () => {
  expect(formatRand(1450000)).toBe('R14 500');
  expect(formatRand(7283)).toBe('R73');
  expect(formatRand(-12000)).toBe('−R120');
  expect(formatRand(0)).toBe('R0');
});
test('parseRand', () => {
  expect(parseRand('12,50')).toBe(1250);
  expect(parseRand('R1 200')).toBe(120000);
  expect(parseRand(' 99 ')).toBe(9900);
  expect(parseRand('12.5')).toBe(1250);
  for (const bad of ['', '0', 'abc', '-5']) expect(parseRand(bad)).toBeNull();
});
```
- [ ] **Step 2:** `npm test rand` → FAIL.
- [ ] **Step 3:** Implement. Display rounds to whole rand (`Math.round(c/100)`). Parse strips `R`, spaces and NBSP, treats one `,` as the decimal point, returns null for ≤ 0 or non-numeric.
- [ ] **Step 4:** `npm test rand` → PASS.
- [ ] **Step 5:** Commit `feat: rand formatting and parsing`.

### Task 3: SA public holidays and scheduled paydays

**Files:**
- Create: `src/core/dates.ts`, `src/core/holidays.ts`, `src/core/paydays.ts`
- Test: `src/core/__tests__/holidays.test.ts`, `src/core/__tests__/paydays.test.ts`

**Interfaces:**
- Produces:
  - `dates.ts`: `toKey(ms: number): DateKey`, `fromKey(k: DateKey): number` (local midnight), `addDays(k: DateKey, n: number): DateKey`, `startOfDay(ms: number): number`, `weekday(k: DateKey): number`
  - `holidays.ts`: `holidayName(k: DateKey): string | undefined`, `isWorkday(k: DateKey): boolean`
  - `paydays.ts`:
    ```ts
    export interface ScheduledPay { key: DateKey; paidOn: DateKey; reason: string | null; landsAt: number }
    export function scheduledPays(s: PaySettings, from: DateKey, to: DateKey): ScheduledPay[]; // sorted by key, key in [from, to]
    export function paysPerYear(f: Freq): number; // 12, 26, 52
    ```
    `key` is the unadjusted payday, `paidOn` the day after the weekend/holiday rule, `landsAt` = `paidOn` at `landTime`. `reason` is the holiday name, or `'a Saturday'` / `'a Sunday'`, when moved.

- [ ] **Step 1: Write failing holiday tests**
```ts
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
```
Fixed holidays: 1 Jan New Year's Day, 21 Mar Human Rights Day, 27 Apr Freedom Day, 1 May Workers' Day, 16 Jun Youth Day, 9 Aug National Women's Day, 24 Sep Heritage Day, 16 Dec Day of Reconciliation, 25 Dec Christmas Day, 26 Dec Day of Goodwill. Easter: anonymous Gregorian algorithm; Good Friday = Easter − 2, Family Day = Easter + 1.

- [ ] **Step 2: Write failing payday tests**
```ts
const base: PaySettings = { usualPay: 1450000, freq: 'monthly', monthDay: 25, weekday: 5, anchor: null, landTime: '15:00', shift: 'before' };
test('Christmas payday, before', () => {
  const p = scheduledPays(base, '2026-12-01', '2026-12-31')[0];
  expect(p).toMatchObject({ key: '2026-12-25', paidOn: '2026-12-24', reason: 'Christmas Day' });
  expect(new Date(p.landsAt).getHours()).toBe(15);
});
test('Christmas payday, after', () => expect(scheduledPays({ ...base, shift: 'after' }, '2026-12-01', '2026-12-31')[0].paidOn).toBe('2026-12-28'));
test('Christmas payday, same', () => expect(scheduledPays({ ...base, shift: 'same' }, '2026-12-01', '2026-12-31')[0].paidOn).toBe('2026-12-25'));
test('last day of month on a Sunday', () => expect(scheduledPays({ ...base, monthDay: 'last' }, '2027-02-01', '2027-02-28')[0].paidOn).toBe('2027-02-26'));
test('clamps day 31 to Feb 28', () => expect(scheduledPays({ ...base, monthDay: 31, shift: 'same' }, '2027-02-01', '2027-02-28')[0].key).toBe('2027-02-28'));
test('weekly Fridays', () => expect(scheduledPays({ ...base, freq: 'weekly', weekday: 5 }, '2026-12-01', '2026-12-31').map(p => p.paidOn)).toEqual(['2026-12-04','2026-12-11','2026-12-18','2026-12-24']));
test('fortnightly from anchor', () => expect(scheduledPays({ ...base, freq: 'fortnightly', anchor: '2026-11-27' }, '2026-12-01', '2026-12-31').map(p => p.paidOn)).toEqual(['2026-12-11','2026-12-24']));
```
- [ ] **Step 3:** `npm test holidays paydays` → FAIL.
- [ ] **Step 4:** Implement the three files. Holidays cached per year. Weekly/fortnightly step from the anchor (weekly: any date with that weekday) in 7 or 14 days.
- [ ] **Step 5:** `npm test holidays paydays` → PASS.
- [ ] **Step 6:** Commit `feat: SA holidays and payday schedule`.

### Task 4: Money sums

**Files:**
- Create: `src/core/money.ts`
- Test: `src/core/__tests__/money.test.ts`

**Interfaces:**
- Consumes: `scheduledPays`, `paysPerYear` (Task 3)
- Produces:
```ts
export function perPay(item: OutItem, freq: Freq): Cents;
export function goalPlan(goal: Goal, savedAtCycleStart: Cents, cycleKey: DateKey, s: PaySettings): { plan: Cents; paysLeft: number };
export interface CycleInput { payIn: Cents; extraIn: Cents; carriedIn: Cents; outItems: OutItem[]; plans: Cents[]; spends: Spend[]; sweeps: Cents; cycleStart: number; nextLandsAt: number | null; now: number; freq: Freq }
export interface CycleSummary { outTotal: Cents; saveTotal: Cents; spendingMoney: Cents; spent: Cents; spentToday: Cents; left: Cents; daysToCover: number; safeToday: Cents }
export function summarise(i: CycleInput): CycleSummary;
```

- [ ] **Step 1: Write failing tests**
```ts
test('monthly rent split for weekly pay', () =>
  expect(perPay({ id:'r', name:'Rent', amount: 400000, schedule:{kind:'monthly',day:1}, auto:false }, 'weekly')).toBe(92308));
test('monthly item with monthly pay is full', () =>
  expect(perPay({ id:'r', name:'Rent', amount: 400000, schedule:{kind:'monthly',day:1}, auto:false }, 'monthly')).toBe(400000));
const s: PaySettings = { usualPay: 1450000, freq: 'monthly', monthDay: 25, weekday: 5, anchor: null, landTime: '15:00', shift: 'before' };
test('goal plan rounds up to R10', () => {
  expect(goalPlan({ id:'d', name:'December', target: 400000, by: '2026-12-15' }, 310000, '2026-11-25', s)).toEqual({ plan: 90000, paysLeft: 1 });
  expect(goalPlan({ id:'s', name:'School', target: 150000, by: '2027-01-10' }, 0, '2026-11-25', s)).toEqual({ plan: 75000, paysLeft: 2 });
});
test('goal past due', () => expect(goalPlan({ id:'x', name:'x', target: 100000, by: '2026-10-01' }, 40000, '2026-11-25', s).plan).toBe(60000));
test('goal reached', () => expect(goalPlan({ id:'x', name:'x', target: 100000, by: '2027-01-01' }, 120000, '2026-11-25', s).plan).toBe(0));
```
Then `summarise` tests, built from one base input: `payIn` 1450000, one everyPay out item of 648800, `plans: [312000]`, spends 170400 on `2026-11-28` and 6000 at `2026-12-01 08:00`, `sweeps` 0, `cycleStart` = `2026-11-25 15:00`, `now` = `2026-12-01 10:00`, `nextLandsAt` = `2026-12-24 15:00`, `freq` monthly.
  - `safe to spend matches demo`: `spendingMoney` 489200, `spent` 176400, `spentToday` 6000, `left` 312800, `daysToCover` 24, `safeToday` 7283.
  - `pay late`: `nextLandsAt: null` → `daysToCover` 1.
  - `carry-over`: `carriedIn: -5000` → `spendingMoney` 484200.
  - `spend before cycle start ignored`: a spend at `2026-11-25 14:00` does not change `spent`.

Sums (spec 7.3):
```
spendingMoney = payIn + extraIn + carriedIn − outTotal − saveTotal
left          = spendingMoney − spent − sweeps
daysToCover   = nextLandsAt ? max(1, ceil((nextLandsAt − startOfDay(now)) / DAY)) : 1
safeToday     = floor((left + spentToday) / daysToCover) − spentToday
```
`perPay`: everyPay → amount; monthly + monthly pay → amount; monthly + other → `round(amount × 12 / paysPerYear)`. `goalPlan`: `rem = max(0, target − savedAtCycleStart)`; `paysLeft = max(1, scheduled keys in [cycleKey, by])`; `plan = min(rem, ceil(rem / paysLeft / 1000) × 1000)`.

- [ ] **Step 2:** `npm test money` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test money` → PASS.
- [ ] **Step 5:** Commit `feat: spending money, goal plans and safe to spend`.

**Can I afford it? (spec 7.10)** — also in this task:
- Create: `src/core/afford.ts`, test `src/core/__tests__/afford.test.ts`
- Produces:
```ts
export type Verdict =
  | { answer: 'yes'; leftToday: Cents }
  | { answer: 'yesBut'; rateBefore: Cents; rateAfter: Cents }
  | { answer: 'no'; short: Cents; fitsAfter: DateKey | null; setAsidePerDay: Cents | null; byDate: DateKey | null };
export function canIAfford(price: Cents, sum: CycleSummary, ctx: { nextPaidOn: DateKey | null; nextSpendingMoney: Cents; normalDaily: Cents; today: DateKey }): Verdict;
```
Rules: `rate = floor((left + spentToday) / daysToCover)`; yes if `price ≤ safeToday`; yesBut if `price ≤ left`, `rateAfter = floor((left + spentToday − price) / daysToCover)`; otherwise no with `short = price − left`; `fitsAfter = nextPaidOn` when `price ≤ nextSpendingMoney`, else `setAsidePerDay = ceil(normalDaily × 0.2 / 1000) × 1000` and `byDate = today + ceil(price / setAsidePerDay)` days.

- [ ] **Step 6: Failing tests** using the `safe to spend matches demo` summary (`left` 312800, `spentToday` 6000, `daysToCover` 24, `safeToday` 7283), `nextPaidOn '2026-12-24'`, `nextSpendingMoney` 489200, `normalDaily` 16300, `today '2026-12-01'`:
  - 5000 → `{ answer: 'yes', leftToday: 2283 }`
  - 45000 → `{ answer: 'yesBut', rateBefore: 13283, rateAfter: 11408 }`
  - 342800 → `answer 'no'`, `short` 30000, `fitsAfter '2026-12-24'`
  - 600000 → `answer 'no'`, `setAsidePerDay` 4000, `byDate '2027-04-30'`
  - left −5000, price 1000 → `answer 'no'`, `short` 6000
- [ ] **Step 7:** `npm test afford` → FAIL, implement, → PASS.
- [ ] **Step 8:** Commit `feat: can I afford it`.

### Task 5: Pay cycles, catch-up, early and late pay, streak

**Files:**
- Create: `src/core/cycles.ts`
- Test: `src/core/__tests__/cycles.test.ts`

**Interfaces:**
- Consumes: `scheduledPays` (Task 3), `summarise` (Task 4)
- Produces:
```ts
export interface Ledger { settings: PaySettings; notifPrefs: NotifPrefs; cycles: Cycle[]; spends: Spend[]; extras: ExtraIn[]; moves: GoalMove[]; outItems: OutItem[]; goals: Goal[]; lateKeys: DateKey[] }
export function catchUp(l: Ledger, now: number): Cycle[];            // returns full cycle list: closes finished cycles, opens due ones
export function currentCycle(cycles: Cycle[]): Cycle | null;         // the open one
export function nextPay(l: Ledger, cycles: Cycle[], now: number): ScheduledPay | null; // first scheduled pay after the current cycle's payKey that is not late-marked; null if current pay is late
export function startEarly(l: Ledger, cycles: Cycle[], now: number, amount: Cents): Cycle[]; // opens next pay's cycle now
export function markLate(l: Ledger, cycles: Cycle[]): { cycles: Cycle[]; lateKeys: DateKey[] }; // reopens previous cycle, current payKey added to lateKeys
export function confirmPay(cycles: Cycle[], cycleId: string, amount: Cents): Cycle[];
export function streak(cycles: Cycle[]): number;                     // consecutive most recent closed cycles with closedLeft ≥ 0
```
Rules: a cycle opens automatically at its `landsAt` with `payIn = usualPay`, `payConfirmed = false`, `carriedIn` = previous `closedLeft`. Opening a cycle closes the previous one, freezing `closedLeft` from `summarise`. A late-marked key never auto-opens; `confirmPay` on "Got paid" opens it. A key that already has a cycle (from `startEarly`) never opens again.

- [ ] **Step 1: Write failing tests**
  - `opens cycle at land time`: settings monthly 25 at 15:00; ledger has cycle for `2026-11-25`; `catchUp` at `2026-12-24 14:59` → 1 cycle; at `15:00` → 2 cycles, second `payKey '2026-12-25'`, first `closedLeft` set.
  - `carries leftover`: first cycle ends with left 23000 → second `carriedIn` 23000.
  - `carries overspend`: left −5000 → `carriedIn` −5000.
  - `catches up three missed cycles`: last cycle `2026-09-25`, now `2026-12-26` → payKeys `09-25, 10-25, 11-25, 12-25`, each `carriedIn` equals previous `closedLeft`.
  - `early pay does not open a second cycle`: `startEarly` at `2026-12-22 09:00` then `catchUp` at `2026-12-24 16:00` → still exactly one cycle with payKey `2026-12-25`; `nextPay` key `2027-01-25`.
  - `late pay`: `markLate` at `2026-12-24 16:00` → current cycle is `2026-11-25` again; `nextPay` → null; `catchUp` does not reopen; `confirmPay`-driven open works.
  - `streak`: closedLeft `[100, −1, 50, 0]` (oldest first) → 2.
- [ ] **Step 2:** `npm test cycles` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` (all) → PASS.
- [ ] **Step 5:** Commit `feat: pay cycles with carry-over, early and late pay`.

### Task 6: SQLite storage and store

**Files:**
- Create: `src/db/schema.ts`, `src/db/repo.ts`, `src/state/budget.ts`
- Test: `src/state/__tests__/budget.test.ts` (repo mocked)

**Interfaces:**
- Consumes: everything in `src/core/`
- Produces:
  - `repo.ts`: `openDb(): Promise<void>`, `loadLedger(): Promise<Ledger | null>` (null before onboarding), `saveSettings`, `saveNotifPrefs(p: NotifPrefs)` (stored in the `settings` row JSON), `upsertOutItem`, `deleteOutItem`, `upsertGoal`, `deleteGoal`, `addSpend`, `deleteSpend`, `addExtra`, `addMove`, `deleteMove`, `saveCycles(c: Cycle[])`, `saveLateKeys(k: DateKey[])`, `setOutPaid(cycleId, outId, paid: boolean)`, `exportAll(): Promise<string>` (JSON), `importAll(json: string): Promise<void>`, `getFlag(name)/setFlag(name, v)`.
  - `budget.ts`: `useBudget` zustand store with `ledger`, `outPaid: Record<cycleId, string[]>`, `ready: boolean`, `load()`, `refresh(now)` (runs `catchUp` and saves), and one action per user action in the screens: `addSpend(amount, category)`, `undoSpend(id)`, `deleteSpend`, `addExtra(amount)`, `toggleOutPaid(outId)`, `addOutItem`, `deleteOutItem`, `addGoal`, `deleteGoal`, `moveToGoal(goalId)` (plan amount), `undoMove(goalId)`, `sweep(goalId)`, `gotPaid(amount)`, `notPaidYet()`, `saveSettings(s)`, `finishOnboarding(draft)`. Selector `useToday(now)` returns `{ summary: CycleSummary, next: ScheduledPay | null, cycle: Cycle, plans: {goal, plan, paysLeft, moved}[], streak: number }`.

Schema: tables `settings(id=1, json)`, `out_items`, `goals`, `goal_moves`, `spends`, `extras`, `cycles`, `out_paid(cycle_id, out_id)`, `flags(name, value)`, plus `PRAGMA user_version = 1`. Amounts INTEGER cents.

- [ ] **Step 1:** Write failing store tests with `jest.mock('../../db/repo')`: `addSpend` adds to ledger and calls `repo.addSpend`; `moveToGoal` adds a `plan` move equal to `goalPlan().plan`; `undoMove` removes it; `refresh` past land time adds a cycle and calls `saveCycles`.
- [ ] **Step 2:** `npm test budget` → FAIL.
- [ ] **Step 3:** Implement schema, repo (expo-sqlite async API), store.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: SQLite storage and budget store`.

### Task 7: Theme and shared components

**Files:**
- Create: `src/ui/theme.ts`, `src/ui/Money.tsx`, `src/ui/Button.tsx`, `src/ui/Card.tsx`, `src/ui/Field.tsx`, `src/ui/Toast.tsx`
- Modify: `app/_layout.tsx` (load fonts, open DB, `useBudget.load()`, route to `/onboarding` when ledger is null)

**Interfaces:**
- Produces: `useTheme(): Theme` (light/dark from `useColorScheme`), `Theme` tokens copied from the demo's CSS `:root` and dark blocks (`bg, surface, ink, muted, line, green, greenSoft, onGreen, amber, amberSoft, red, redSoft`), fonts `display: BricolageGrotesque_800ExtraBold`, `body: InstrumentSans_400Regular`, `bodyBold: InstrumentSans_600SemiBold`. `<Money cents size? tone?>`, `<Button title onPress kind="primary"|"ghost"|"quiet">`, `<Card tone?>`, `<Field label ...TextInputProps>`, `showToast(msg, undo?)`.

- [ ] **Step 1:** Implement. Light and dark values exactly as in `tot-payday.html`.
- [ ] **Step 2:** `npx expo start`, open on Android emulator or phone (Expo Go), check light and dark: app opens to a blank onboarding route without errors.
- [ ] **Step 3:** Commit `feat: theme and shared components`.

### Task 8: Onboarding

**Files:**
- Create: `app/onboarding.tsx`, `src/onboarding/steps/*.tsx` (one per step), `src/onboarding/draft.ts`
- Test: `src/onboarding/__tests__/onboarding.test.tsx`

**Interfaces:**
- Consumes: `finishOnboarding(draft)` (Task 6), components (Task 7)
- Produces: `OnboardingDraft = { settings: PaySettings; notifPrefs: NotifPrefs; outItems: OutItem[]; goal: Goal | null }`

Steps exactly as spec 7.8: Welcome ("Everything stays on your phone. No bank login, no account."), Pay, When (frequency, day or weekday, anchor for fortnightly, land time), Weekend and holiday rule (three options as in spec 7.1), Money out first (suggestion chips: Board/rent, Family, Taxi, Stokvel, Debit orders → name prefilled, user adds amount, schedule, debit order switch), Savings goal (Skip; suggestions Emergency fund, December, January school costs), Reminders (one switch per row of the spec 7.9 table, grouped Payday / Savings / Spending and bills, all off; time pickers for morning number and log reminder; asks Android notification permission only when the first switch is turned on), Your number ("You can spend R412 a day until Thu 24 Dec." from `summarise`). Back on every step, progress dots. Next disabled on Pay until `parseRand` is not null.

- [ ] **Step 1:** Failing test: render onboarding, Next on Pay step is disabled with empty input, enabled after typing `14500`; finishing calls `finishOnboarding` with `usualPay: 1450000`.
- [ ] **Step 2:** `npm test onboarding` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS. Run on device: complete onboarding with monthly 25th 15:00, "day before", Board R3 500; final screen shows a daily number and payday Thu 24 Dec (when run in December 2026).
- [ ] **Step 5:** Commit `feat: onboarding`.

### Task 9: Today screen

**Files:**
- Create: `app/(tabs)/_layout.tsx` (tabs: Today, Out first, Goals, Setup), `app/(tabs)/index.tsx`, `src/today/QuickAdd.tsx`, `src/today/PayTrack.tsx`, `src/today/cards.tsx`
- Test: `src/today/__tests__/QuickAdd.test.tsx`

**Interfaces:**
- Consumes: `useToday(now)` and actions (Task 6)

Contents and copy per spec 7.7 and the demo: payday line and moved-payday reason, big safe-to-spend (red "over today. Tomorrow's amount gets smaller." when negative), track, "R3 128 left of R4 892 spending money · 24 days to cover", payday check-in card ("Got paid? How much came in?" prefilled with usual pay) while current cycle `payConfirmed` is false, save-first card, leftover sweep card (last 36 h, left > 0), quick add, "Extra money in" button, streak, this pay's spending list with delete, "Got paid early" (within 4 days of next pay; asks amount), "Not paid yet?" (up to 3 days after cycle start, only if `payConfirmed` is false), "Waiting for pay" card when late. "Can I afford it?" button opens a sheet (`src/today/Afford.tsx`): price field, answer with the spec 7.10 copy built from `canIAfford`, and "Bought it" + category chips after yes / yesBut. One-time tip on first visit (flag `todayTip`). Re-run `refresh(Date.now())` on focus and when the app returns to foreground.

- [ ] **Step 1:** Failing test: typing `60` and tapping `Takeaways` calls `addSpend(6000, 'Takeaways')` and shows toast `Added R60 Takeaways` with Undo; tapping a category with empty amount shows `Type an amount first, then tap the category.` and calls nothing.
- [ ] **Step 2:** `npm test QuickAdd` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS. On device: add, undo, delete spending; number updates. "Can I afford it?" with a small, medium and huge price shows Yes, Yes but and No; "Bought it" logs the spend.
- [ ] **Step 5:** Commit `feat: Today screen`.

### Task 10: Out first, Goals and Setup screens

**Files:**
- Create: `app/(tabs)/out.tsx`, `app/(tabs)/goals.tsx`, `app/(tabs)/setup.tsx`

**Interfaces:**
- Consumes: store actions (Task 6), components (Task 7)

Out first: sum line `R14 500 pay − R6 488 out first − R1 990 savings = R6 022 to spend` (uses this cycle's `payIn + extraIn + carriedIn`), list with "Mark paid"/"Paid ✓" or "Debit order" label, schedule label ("Every pay" / "Monthly on the 1st"), delete, add form. Goals: progress, "R900 this pay (1 pay left)", "Done, I moved it" / "Moved R900 this pay" + Undo, "Reached", add form with date picker. Setup: the same fields as onboarding steps 2–4, plus Export backup / Import backup (Task 11) and notification switches (Task 11).

- [ ] **Step 1:** Implement the three screens.
- [ ] **Step 2:** On device: change pay day in Setup → Today's payday line updates immediately; add a weekly-pay rent of R4 000 monthly → shows R923 a pay in the sum line.
- [ ] **Step 3:** `npm test` and `npx tsc --noEmit` → PASS.
- [ ] **Step 4:** Commit `feat: Out first, Goals and Setup screens`.

### Task 11: Notifications and backup

**Files:**
- Create: `src/notify.ts`, `src/backup.ts`
- Modify: `app/(tabs)/setup.tsx`, `src/state/budget.ts` (reschedule after any change)
- Test: `src/__tests__/notify.test.ts`

**Interfaces:**
- Produces: `planNotifications(l: Ledger, cycles: Cycle[], now: number): { kind: NotifKind; at: number; body: string }[]` (pure; uses `l.notifPrefs`; covers `now` to `now + 14 days`), `milestoneFor(goal: Goal, savedBefore: Cents, savedAfter: Cents): string | null` (pure; "… is halfway there." / "… is reached."), `scheduleAll(l, cycles, now)` (cancels all, schedules the plan with expo-notifications), `exportBackup(): Promise<void>` (writes JSON to cache, opens share sheet), `importBackup(): Promise<boolean>` (document picker, validates `version: 1`, confirms in-app before replacing).

Timing and copy: exactly the spec 7.9 table. Conditional ones (`savingsNotDone`, `unpaidNudge`) are planned only while the condition holds at planning time; `scheduleAll` runs after every store action, so they drop once fixed. `morning` is planned for each of the next 14 days with that day's `safeToday` assuming no more spending. `milestones` fires immediately from `moveToGoal`/`sweep` when `milestoneFor` returns text. Setup shows the same switches and times as onboarding.

- [ ] **Step 1:** Failing tests for `planNotifications`, sample ledger (monthly 25th 15:00, before; Funeral cover R189 debit order on the 1st; Board hand-paid, not marked; December goal plan not moved), cycle started `2026-11-25 15:00`, now `2026-11-26 10:00`, all prefs on:
  - `checkIn` at `2026-12-24 15:00`, `saveFirst` at `2026-12-24 16:00`, `countdown` at `2026-12-21 07:00`, `sweep` at `2026-12-23 18:00`, `halfway` at `2026-12-10 12:00` — only those inside the 14-day window appear (so here: `debitHeadsUp` at `2026-11-30 18:00`, `savingsNotDone` at `2026-11-28 18:00`, `unpaidNudge` at `2026-11-27 18:00`, 14 `morning`, 14 `logReminder`); at `now = 2026-12-01 10:00` `halfway` appears; at `now = 2026-12-20 10:00` `countdown`, `sweep`, `checkIn`, `saveFirst` appear.
  - all prefs off → empty list.
  - Board marked paid → no `unpaidNudge`.
  - `milestoneFor`: target 400000, 190000 → 210000 returns halfway text; 390000 → 400000 returns reached text; 100000 → 150000 returns null.
- [ ] **Step 2:** `npm test notify` → FAIL.
- [ ] **Step 3:** Implement both files and the Setup switches and buttons.
- [ ] **Step 4:** `npm test` → PASS. On device: export, delete app data, import → same Today number.
- [ ] **Step 5:** Commit `feat: local notifications and backup`.

### Task 12: Android release build

**Files:**
- Modify: `app.json` (name "Tot Payday", Android package `za.totpayday.app`, icon placeholder, `android.blockedPermissions: ["android.permission.INTERNET"]` for release only via `app.config.ts` when `APP_VARIANT=production`)
- Create: `eas.json` (profiles `preview` → APK, `production` → AAB), `docs/privacy-policy.md`

- [ ] **Step 1:** Write `docs/privacy-policy.md`: no data collected, everything stays on the phone, backup files are created and shared only by the user.
- [ ] **Step 2:** `npx eas build -p android --profile preview` (needs a free Expo account, owner signs in) → APK installs on an Android phone, onboarding to Today works with no network.
- [ ] **Step 3:** `npm test` and `npx tsc --noEmit` → PASS.
- [ ] **Step 4:** Commit `chore: Android build config and privacy policy`.

Play Store upload (developer account, listing, data safety form) is the owner's job (spec section 10).
