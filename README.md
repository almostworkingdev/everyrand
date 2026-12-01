# EveryRand

A free, offline Android budget app for South Africans. It runs payday to payday and shows one number: what you can safely spend today and still make it to your next pay.

- **Payday to payday:** monthly (any day or the last day), weekly or every second week, with the time the money lands.
- **Weekends and public holidays:** SA public holidays are built in; you choose whether pay moves to the day before, the day after, or stays.
- **Money that goes out first:** board or rent, money for family, stokvel, debit orders. Monthly bills are split across weekly pay.
- **Savings goals:** the app works out what to move each pay, reminds you to save first, and offers to save leftovers before payday.
- **Can I afford it?** Type a price and get yes, yes but, or no, with the reason.
- **Pay changes:** type what actually came in each payday; leftovers and overspending carry over.
- **Reminders:** eleven optional local notifications, all off by default.
- **Private:** no account, no bank login, no internet. A backup file you share yourself.

## Run it

```bash
cd everyrand-app
npm install
npx expo start
```

The app uses native modules (SQLite, notifications), so use a development build: `npx expo run:android` or `npx eas-cli@latest build -p android --profile development`.

## Test

```bash
cd everyrand-app
npm test
npx tsc --noEmit
npx expo lint
```

The money and date rules live in `everyrand-app/src/core/` and are covered by unit tests.

## Build for the Play Store

```bash
cd everyrand-app
npx eas-cli@latest build -p android --profile production
```

Production builds block the internet permission. Privacy policy: [docs/privacy-policy.md](docs/privacy-policy.md).

## Docs

- Design: [docs/2026-12-01-tot-payday-design.md](docs/2026-12-01-tot-payday-design.md)
- Build plan: [docs/superpowers/plans/2026-12-01-tot-payday.md](docs/superpowers/plans/2026-12-01-tot-payday.md)
- Clickable web demo of the logic: [everyrand-demo.html](everyrand-demo.html)
