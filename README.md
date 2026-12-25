# Stop Procrastinating

**Your AI agent is working. Put the reels down.**

An Android app that keeps Instagram, YouTube and Snapchat blocked until you earn time with something real: drinking water, reading, working out, learning a skill or calling family. While your AI agent is working on your laptop, scrolling costs double.

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), track **Resolution 05 · Stop Procrastinating**. The first commit was made on 25 December 2026 at 00:03 IST, after the hackathon opened.

![Home, block screen, buying time and the unlock timer](docs/screens/core-loop.png)

*These pictures come from an earlier browser preview that used a real API, with the Android-only parts replaced by stand-ins.*

> **The app has no backend right now.** `apps/app/src/mock` stands in for it and keeps everything on the phone. The API and the laptop command that used to be here are in this repo's history.

## How it works

1. You open a blocked app. The block screen covers it.
2. You do a task and earn one of four coins: Mind, Health, Strength or Charisma.
3. You spend coins on 5 or 10 minutes. The clock only runs while a blocked app is open.
4. When the minutes run out, the block returns.
5. Claude Code hooks on your laptop report `working` or `idle`. Prices double while the agent works.
6. When it finishes, you see how long it worked and what you earned meanwhile.

## What works today

"Mocked" means the screens work, with sample data from the phone.

| Part | State |
|---|---|
| Accounts with a username | Mocked |
| Fingerprint lock on the phone | Built |
| Coins, prices, unlocks, water tracking, streak | Mocked |
| One free 2-minute emergency pass a day | Mocked |
| Laptop pairing and agent status | Mocked: **Copy** on the pairing screen pairs a demo laptop, which works for 3 minutes and rests for 2 |
| Blocking on a real phone | Built, **not yet tested on a phone** |
| Reading five classic chapters | Built |
| Chapters read aloud by Sarvam Bulbul | Mocked with a placeholder clip |
| A quiz on each chapter, written by Sarvam 105B | Mocked with sample questions |
| Workout photo check (Gemma 4 on Sarvam) and spoken log (Sarvam Saaras) | Next |
| Family call check, leaderboard, share card | Next |

![Choosing a chapter, reading, the quiz and the block screen](docs/screens/reading.png)

### Sarvam in the app

Planned, and not connected right now:

| Product | What it will do |
|---|---|
| **Bulbul** (`bulbul:v4-flash`) | Read chapters aloud |
| **Sarvam 105B** (`sarvam-105b`) | Write a quiz about each chapter, and check it |

The books are public-domain texts from [Project Gutenberg](https://www.gutenberg.org), stored in the repo so that a slow website cannot break the app.

### Prices and earnings

| Coin | Earned by | 5 minutes | While the agent works |
|---|---|---|---|
| Mind | 2 per chapter or quiz | 4 | 8 |
| Health | 1 per glass of water, 6 a day at most | 3 | 6 |
| Strength | 4 per checked workout | 2 | 4 |
| Charisma | 1 per family call of 3 minutes or more | 1 | 2 |

You pay with one kind of coin at a time. Ten minutes costs twice as much as five.

## The repo

| Folder | What it is |
|---|---|
| `apps/app` | The Android app: Expo, React Native, Uniwind |
| `apps/api` | An empty starter for the API: Bun, Hono, Drizzle, Postgres |
| `apps/pairer` | A Rust window for pairing. A shell for now |
| `apps/web` | The landing page |

[docs/decisions.md](docs/decisions.md) explains the choices that differ from our first plan. Its backend parts describe the API that was removed for now.

## Set it up

You need [Bun](https://bun.com) 1.4.

```bash
bun install
```

### The app

Expo Go will not work, because the blocker is native code. Install a development build once:

```bash
bunx eas-cli login                       # an Expo account with access to the playcosi project
bun run --cwd=apps/app build:dev         # Expo builds the APK and gives you an install link
bun run dev:app                          # then open the installed app
```

We always build through Expo, so nobody needs Java or the Android SDK.

The phone and the computer must be on the same network.

## Check your changes

```bash
bun run check   # format, lint, types and tests; apps/pairer needs Rust
```

## Working on it

- Branch from `main` with a name such as `feat/book-reader`, and open a pull request.
- Adding a native package or editing `app.json` needs a new build. Everything else reaches the installed app without one.
- This repo is public. Keys belong in `.env` files, which git ignores.
