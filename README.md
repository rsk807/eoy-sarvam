# Stop Procrastinating

**Your AI agent is working. Put the reels down.**

An Android app that keeps Instagram, YouTube and Snapchat blocked until you earn time with something real: drinking water, reading, working out, learning a skill or calling family. While your AI agent is working on your laptop, scrolling costs double.

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), track **Resolution 05 · Stop Procrastinating**. The first commit was made on 25 December 2026 at 00:03 IST, after the hackathon opened.

![Home, block screen, buying time and the unlock timer](docs/screens/core-loop.png)

*These pictures come from a browser preview that uses the real API, with the Android-only parts replaced by stand-ins.*

## How it works

1. You open a blocked app. The block screen covers it.
2. You do a task and earn one of four coins: Mind, Health, Strength or Charisma.
3. You spend coins on 5 or 10 minutes. The clock only runs while a blocked app is open.
4. When the minutes run out, the block returns.
5. Claude Code hooks on your laptop report `working` or `idle`. Prices double while the agent works.
6. When it finishes, you see how long it worked and what you earned meanwhile.

## What works today

| Part | State |
|---|---|
| Accounts with a username, and a fingerprint lock on the phone | Built |
| Coins, prices, unlocks, water tracking, streak | Built |
| One free 2-minute emergency pass a day | Built |
| Laptop pairing and agent status | Built |
| Blocking on a real phone | Built, **not yet tested on a phone** |
| Reading five classic chapters, read aloud by Sarvam Bulbul | Built |
| A quiz on each chapter, written by Sarvam 105B | Built |
| Workout photo check (Gemma 4 on Sarvam) and spoken log (Sarvam Saaras) | Next |
| Family call check, leaderboard, share card | Next |

![Choosing a chapter, reading, the quiz and the block screen](docs/screens/reading.png)

### Sarvam in the app

| Product | What it does | Where |
|---|---|---|
| **Bulbul** (`bulbul:v4-flash`) | Reads chapters aloud. Each part is made once and then served from Postgres. | `apps/api/src/sarvam.ts` |
| **Sarvam 105B** (`sarvam-105b`) | Writes a quiz about the chapter, then answers it in a separate check. Only questions with one defensible answer are kept. | `apps/api/src/sarvam.ts` |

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
| `apps/api` | The API: Bun, Hono, Drizzle, Postgres |
| `apps/laptop` | The command that pairs a laptop and installs the Claude Code hooks |
| `apps/pairer` | A Rust window for pairing. A shell for now; `apps/laptop` does the job |
| `apps/web` | The landing page |

[docs/decisions.md](docs/decisions.md) explains the choices that differ from our first plan.

## Set it up

You need [Bun](https://bun.com) 1.4 and Docker.

```bash
bun install

cp apps/api/.env.example apps/api/.env   # then paste your Sarvam key into it
docker compose up -d                     # Postgres
bun run --cwd=apps/api db:migrate
bun run dev:api                          # http://localhost:3000
```

### The app

Expo Go will not work, because the blocker is native code. Install a development build once:

```bash
cp apps/app/.env.example apps/app/.env   # set your computer's network address
bun run --cwd=apps/app android           # builds here and installs on a phone connected by USB
bun run dev:app                          # then open the installed app
```

Building here needs Java 17, and the Android SDK with `platforms;android-37.0`, `build-tools;37.0.0` and `ndk;27.1.12297006`. Members of the playcosi Expo team can run `build:dev` instead, which builds in the cloud.

The phone and the computer must be on the same network. The `main` build needs an API with an `https` address, because Android refuses plain `http` in release builds.

### The laptop

Open **Profile → Pair a laptop** in the app, then run the command it shows from this folder:

```bash
bun run pair 482910 --api http://192.168.1.10:3000
```

It asks before it adds hooks to `~/.claude/settings.json`, and keeps a copy of the file as it was. The hooks send only `working` or `idle`, never your prompts, code or file names. To undo it, run `bun run unpair`.

## Check your changes

```bash
bun run check   # format, lint, types and tests; apps/pairer needs Rust
bun test        # only the API and laptop tests; needs nothing else
```

The API tests run the real migrations in an in-memory Postgres, so they don't need Docker.

## Working on it

- Branch from `main` with a name such as `feat/book-reader`, and open a pull request.
- After changing `apps/api/src/db/schema.ts`, run `bun run --cwd=apps/api db:generate` and commit the new migration.
- Adding a native package or editing `app.json` needs a new build. Everything else reaches the installed app without one.
- This repo is public. Keys belong in `.env` files, which git ignores.
