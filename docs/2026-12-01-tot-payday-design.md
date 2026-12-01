# EveryRand: design (working name was Tot Payday)

Date: 2026-12-01
Status: approved by owner, 2026-12-01
Clickable demo (web mock of the same logic): https://claude.ai/artifact/AapYHgnM44zXKjchMuEh4Q, source in `everyrand-demo.html` next to this folder.

## 1. Intent and why

A budget app for South Africans that stops people running out of money halfway through the month. The owner wants it to help people save, save more consistently, and get from one payday to the next without being broke.

It is for other people, not only the owner. Most target users are on Android.

Most budget apps are built for the US or UK. They use calendar months, assume bank sync, and miss how pay works here: paid on the 25th (or weekly, or fortnightly), pay landing at a set time of day, payday moving when it falls on a weekend or public holiday, and money that leaves before any spending starts (board, money for family, debit orders).

## 2. Goals

1. One number answers "what can I spend today?": **safe to spend today**.
2. The budget runs payday to payday, never by calendar month.
3. Logging spending takes under 5 seconds: type an amount, tap a category.
4. Saving happens first, on payday, toward goals with dates.
5. Works fully offline. No account, no server, nothing leaves the phone.
6. Free to run. The only cost is the Play Store developer fee ($25 once).

## 3. Non-goals (v1)

- Deals, promo codes, specials, live prices (Uber, Bolt, petrol, electricity). Dropped by the owner.
- Bank statement upload or bank sync. Dropped by the owner: users will not trust it, even if local.
- Accounts, logins, cloud sync, multiple devices, sharing a budget with someone.
- iPhone release. Expo keeps the option open for later.
- Languages other than English.
- Investment, tax or debt advice.

## 4. Anti-goals (failure even if it works)

- Logging a purchase feels like admin. If adding spending takes more than a few taps, people stop and the numbers go wrong.
- The app asks for anything that feels like it could leak: bank login, ID number, phone number, email.
- The "safe to spend" number jumps early on payday morning before the money has landed, or stays wrong when pay comes early or late.
- Shaming language. The tone is plain and practical, never "you failed".

## 5. Constraints

- Android first, Play Store distribution.
- All data on the device. No network calls at all in v1 (also keeps POPIA risk low: no personal data is collected or processed off the device).
- South African context: amounts in rand, SA public holidays, SA pay patterns.
- Built and maintained by one person; keep the stack small.

## 6. Approaches considered

| Approach | Trade-offs |
|---|---|
| **Expo (React Native, TypeScript)** — picked | One codebase, Android now and iPhone later. Free cloud or local APK builds. Large ecosystem (SQLite, local notifications). Slightly bigger app than native. |
| Kotlin + Jetpack Compose (native Android) | Best Android feel and smallest app. Android only; a later iPhone version is a rewrite. Slower to build alone. |
| Website app (PWA) wrapped for Play Store | Reuses the demo almost directly. Feels less like a real app; local notifications and storage are less reliable on Android. |

Picked: Expo. The owner asked for "an app, mostly Android" and left the how to the builder; this was the builder's call, not the owner's choice.

## 7. What the owner decided

### 7.1 Pay setup (first run)

The first-run setup asks:

- **Take-home pay** per pay (rand).
- **How often:** monthly, every second week, or weekly.
- **Pay day:** monthly: a day 1–31 or "last day of the month". Weekly: a weekday. Fortnightly: a weekday plus one recent payday as the anchor.
- **Time the money lands** (for example 00:00 or 15:00). Owner's reason: people get paid on a day but at a set time. Until that time, payday still counts as the old pay cycle.
- **Weekend and public holiday rule**, chosen per user because it depends on the workplace (owner has been paid the Monday after, and once on a Sunday):
  - the working day before
  - the next working day
  - on the day anyway
- **Money that goes out first** (see 7.2).
- **Savings goals** (optional, see 7.4).

Users can change all of this later in Setup.

### 7.2 Money that goes out first

Owner's example: "I pay my board before I spend my money." A list of fixed amounts that leave before spending starts: board or rent, money for family, stokvel, taxi fare for the month, debit orders.

Each item has: name, amount, when (on payday, or on a set day of the month), and whether it is a **debit order** (comes off by itself) or **paid by hand**. Hand-paid items get a "Mark paid" tick each cycle.

### 7.3 The money sum

Pay can differ each payday (owner decided). The "usual pay" from setup is only the starting guess. When pay lands, the app asks "How much came in?", filled in with the usual amount. An **"Extra money in"** button adds bonuses, overtime or side money to the current cycle.

Leftover and overspending **carry over** (owner decided). Money left at the end of a cycle that wasn't swept into a goal adds to the next cycle's spending money. Overspending comes off it. This keeps the app close to what is really in the bank.

```
spending money = pay that came in + extra money in + carried over
                 − money out first − savings for this pay
left           = spending money − spent since payday
safe to spend today = (left at start of today) ÷ (days until payday, counting today) − spent today
```

"Days until payday" counts from the start of today to the moment pay lands, rounded up. If pay lands at 15:00 on the 24th, the 24th counts as a day to cover.

When safe to spend is negative, show it in red as "over today" and say tomorrow's amount gets smaller.

### 7.4 Saving

The owner asked for a proposal and accepted this one:

1. **Save first.** On payday the app shows "Move R500 to savings first". That amount is already off spending money.
2. **Goals with dates**, for example "December holiday R4 000 by 15 Dec". Amount per pay = what was left to save at the start of this pay ÷ paydays left until the goal date, rounded up to R10. Suggested goals: emergency fund, December, January school costs.
3. **Leftover sweep.** In the last 36 hours before payday, if money is left, offer "R230 left. Save it?" to a chosen goal.
4. **Streak:** pay cycles in a row that ended with money left (left ≥ 0).

The app cannot move real money. The user moves it in their banking app and taps "Done, I moved it".

### 7.5 Logging spending

Typed in by hand only. The Today screen has an amount field and category buttons: Food, Transport, Airtime & data, Electricity, Takeaways, Going out, Other. Typing the amount and tapping a category saves it. Show an "Undo" toast for 4 seconds. Spending can be deleted from the list.

### 7.6 Payday moves

- **Public holidays** are built in and worked out on the phone: the 10 fixed-date holidays, Good Friday and Family Day (from the Easter date), and a holiday on a Sunday moves to the Monday. No fetching.
- **Payday check-in:** when pay is due to land, a notification and a card ask "Got paid? How much came in?" with the usual amount filled in.
- **"Got paid early"**: shown within 4 days of payday. Asks the amount, starts the new cycle now; the next payday is the one after.
- **"Not paid yet?"**: shown up to 3 days after payday. Marks pay as late: the cycle stays open, a "Waiting for pay" card shows, and "Got paid" starts the new cycle when it lands.

### 7.7 Screens

Four tabs, as in the demo:

- **Today:** when payday is (and why it moved, if it did), safe to spend today, progress bar to payday, "R3 128 left of R4 892", save-first card, leftover sweep card, quick add, streak, this pay's spending, got paid early / not paid yet.
- **Out first:** the sum line, the list with Mark paid ticks and debit order labels, add form.
- **Goals:** each goal with progress, amount for this pay, Done/Undo; add form.
- **Setup:** pay settings and the weekend/holiday rule.

### 7.8 Onboarding

The owner wants a proper onboarding and approved this flow, one question per screen:

1. **Welcome:** what the app does, plus "Everything stays on your phone. No bank login, no account."
2. **Pay:** usual take-home amount.
3. **When:** how often, which day, what time it lands.
4. **Weekend and holiday rule:** working day before, next working day, or on the day.
5. **Money out first:** tap-to-add suggestions (Board/rent, Family, Taxi, Stokvel, Debit orders), then amounts and dates.
6. **Savings goal:** optional, with Skip. Suggestions: emergency fund, December, January school costs.
7. **Reminders:** a switch for each notification in 7.9, all off until the user turns them on.
8. **Your number:** "You can spend R412 a day until Thu 24 Dec."
9. **First visit to Today:** a one-time tip: "Type an amount, tap what it was for."

Every step has Back. Progress dots at the top. Setup can't finish until pay amount and pay day are filled in.

### 7.9 Notifications

Owner decided: every notification is opt-in, offered in onboarding, saved with the user's settings, and changeable in Setup. All are scheduled on the phone; nothing is pushed from a server. The owner picked all eleven:

| Notification | When | Example |
|---|---|---|
| Payday check-in | when pay is due to land | "Got paid? How much came in?" |
| Save first | 1 hour after pay lands | "Move R900 to savings first." |
| Payday countdown | 3 days before payday, at the morning time | "3 days to payday. R412 a day." |
| Halfway check | midday at the middle of the pay cycle | "Halfway to payday. R2 100 left." |
| Leftover sweep | 18:00 the day before payday | "R230 left before payday. Save it?" |
| Savings not done | 18:00, 3 days after payday, only if a goal's amount isn't marked moved | "R900 for December isn't moved yet." |
| Goal milestones | when a goal passes halfway and when it's reached | "December holiday is halfway there." |
| Morning number | every day at a chosen time (default 07:00) | "Safe to spend today: R412." |
| Log reminder | every day at a chosen time (default 20:00) | "Anything to add from today?" |
| Debit order heads-up | 18:00 the day before a debit order | "Funeral cover R189 comes off tomorrow." |
| Unpaid bill nudge | 18:00, 2 days after payday, if a hand-paid item isn't marked paid | "Board isn't marked paid yet." |

Builder's calls: notifications are re-planned after every change, for the next 14 days, so their amounts stay current. A notification whose condition is no longer true (goal already moved, bill already paid) is cancelled.

### 7.10 Can I afford it?

Owner decided: the user types only a price (no item name) and gets yes or no with a reason. Worked out on the phone from the numbers above; no AI, no network. Savings and money out first are never counted as available.

- **Yes:** price ≤ safe to spend today. "You'll still have R112 left for today."
- **Yes, but:** price ≤ left before payday. Shows the daily amount before and after: "Your daily amount goes from R133 to R114 until Thu 24 Dec."
- **No:** price > left. "You'd be R300 short." Then either "After payday on Thu 24 Dec it fits." (price ≤ next pay's expected spending money) or "Put aside R40 a day and you can buy it by 30 Apr." (bigger than a whole pay).

After Yes or Yes, but: a "Bought it" button logs the price as spending (user picks the category).

Builder's call: the daily set-aside for big items is 20% of a normal day's spending money (next pay's expected spending money ÷ days in the pay cycle), rounded up to R10.

### 7.11 Look

The demo's look (green from the R10 note, Bricolage Grotesque for numbers, Instrument Sans for text, light and dark themes) carries over.

## 8. Builder's calls (owner can override)

- **Storage:** SQLite on the phone (`expo-sqlite`). Amounts stored as whole cents (integers), shown as whole rand.
- **Lost phone:** "Export backup" saves one file the user can put in Google Drive or WhatsApp to themselves via the Android share sheet; "Import backup" restores it. Nothing is uploaded by the app.
- **Monthly items with weekly or fortnightly pay:** each "out first" item is either "every pay" or "monthly on day N". With weekly or fortnightly pay, a monthly item is split across pays as a set-aside (R4 000 rent ≈ R920 a week: amount × 12 ÷ pays per year). Taking it all from one cycle would show a big negative one week and too much the rest. With monthly pay, it comes off in full each cycle. (The demo treats everything as per pay.)
- **Changes mid-cycle:** changing pay settings, out-first items or goals applies to the current cycle straight away. When a cycle ends, its figures (pay in, out first, saved, spent, left) are saved as a closed cycle and never recalculated. Cycles the app wasn't opened for are closed on next open, in order, so carry-over and the streak stay correct. Backups include closed cycles.
- **No sample data in the real app.** First launch opens setup.
- **Privacy:** no analytics, no ads, no network permission in v1. A short privacy policy page is still needed for the Play Store listing.

## 9. Left to the builder

- Project structure, state management, navigation library, test setup.
- Exact screen layout details within the demo's design.
- Onboarding copy, within the flow in 7.8.
- App icon and Play Store listing images.

## 10. Owner tasks (only the owner can do these)

- Create the Google Play developer account ($25) and verify identity.
- ~~Choose the final app name~~ Done: EveryRand (owner, 2026-12-01).
- Approve this document.


## 11. Changes after v1 (owner, 2026-12-01)

- **Release key:** builds are signed with the owner's own key (kept in `credentials/` and GitHub secrets).
- **In-app updates:** on launch the app checks `latest.json` on the newest GitHub Release and offers "Update now"; the APK is SHA-256 checked and Android's installer opens. This replaces the earlier "no network calls" constraint: the only network use is this check and download.
- **Where it went** (spending by category this pay), **past pays** (finished cycles), **edit a spend**.
- **Savings deduct on Done** (owner, 2026-12-01): planned savings no longer come off spending money on payday. They come off when the user taps "Done, I moved it". "Can I afford it?" counts unmoved savings as available.
