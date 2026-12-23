# moneyverse

A personal money tracker: fast manual entry, every account including investments, and charts of where money goes and how net worth develops. English and Czech interface (Czech unless English is chosen in Settings); CZK, EUR and USD. Built for one person now, maybe a few friends later. The app is not open for sign-up.

## How it works

Log an expense, income or transfer in a few taps from a keypad sheet. Cash-like accounts (checking, credit card, savings) get their balance from transactions; investment accounts (brokerage, crypto, funds, retirement) get one value a month. Everything converts to CZK for net worth, balance and category charts.

The code so far is the project setup; features arrive one PR at a time in the order in [the specification](docs/SPEC.md#planning-and-open-questions). Current state: [docs/STATUS.md](docs/STATUS.md).

## Getting started

Requires Node 26 (see `.nvmrc`) and pnpm (the version in `packageManager`).

```sh
nvm use
pnpm install --frozen-lockfile
cp .env.example .env.local   # then set BETTER_AUTH_SECRET, see the file
pnpm dev
```

`pnpm dev` builds a local database with invented data. Sign in as one of its people at <http://localhost:3000/prihlaseni/ukazka>; [seeds/README.md](seeds/README.md) says what each one shows.

`pnpm verify` runs the format check, lint, typecheck and production build, as CI does.

## Documentation

- [Project specification](docs/SPEC.md): scope, acceptance criteria, technical approach, limitations and open questions.
- [Design source of truth](docs/design/README.md): the mockups, the clickable prototype and the design system.
- [Decision records](docs/decisions/README.md): reasons for significant technical or product choices.
- [Assumptions](docs/assumptions.md) and [runbook](docs/runbook.md). The backlog is the Moneyverse project (`MON`) in the owner's Vikunja queue, which is private ([AGENTS.md](AGENTS.md), "Task queue (Vikunja)").
- [Discovery](docs/discovery/money-tracker/handover.md): what was approved before coding started, and why.

Agents working in this repository follow [AGENTS.md](AGENTS.md).
