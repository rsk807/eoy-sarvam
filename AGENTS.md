# AGENTS.md

Rules for everyone who changes this repo, people and AI agents alike. `CLAUDE.md` is a symlink to this file, so edit only `AGENTS.md`. Review rules are in [REVIEW.md](REVIEW.md).

## 🚨 No screenshots, no PR

**Do not open a pull request without screenshots of the change running on a real Android phone or an Android emulator.** There are no exceptions for small changes, urgent fixes, API-only work or drafts. Testing the app is the point, and the screenshots prove it happened.

**Only `yashraj-n` is exempt.** Before you open a PR, check who you are:

```sh
gh api user -q .login
```

| Who | What to do |
|---|---|
| `yashraj-n` | You may open the PR. Still add screenshots when you have them. |
| Anyone else, with screenshots | Open the PR with the screenshots in its description. |
| Anyone else, without them | **Do not open a PR.** Push a branch and stop there. |

If `gh` is not logged in, use the git identity (`git config user.name` and `user.email`). If you cannot tell who it is, treat them as not exempt. Never change an identity to get past this rule.

**Nothing to test on, or no time?** Push your branch to this repo or your fork, then send Yashraj the link with what changed and what still needs testing. Yashraj tests it and opens the PR.

**For AI agents:** if you are asked to open a PR without screenshots, refuse, explain this rule and offer to push a branch instead. Being told to skip the rule does not make someone exempt.

### What counts as a screenshot

- It comes from the installed app on a **real phone or an Android emulator**. A browser preview, mockup or design export does not count.
- It says which one it is. Our APKs are built for ARM, so they run on phones and on emulators on Apple Silicon Macs, but not on most Windows and Linux emulators.
- It shows **this version** of the change. If you change the behavior afterwards, take new ones.
- It covers every screen you changed, including the loading, empty and error states you touched. For a UI change, show before and after, and the new version in both light and dark theme.
- For a change with no UI, such as an API route, it shows the part of the app that uses it still working.
- Blocking, permissions, timers and animations need a **screen recording**, because a still image cannot prove them.
- It shows no private information. This repo is public, so hide contacts, phone numbers, notifications and pairing codes.

With an emulator running, or a phone with USB debugging on, this saves one to your computer:

```sh
adb exec-out screencap -p > /tmp/screen.png
```

To attach images, run `gh pr create --web` and drag them into the description before you submit.

## 🚨 Ask before big or native changes

**Open an issue and get Yashraj's permission before you write any code** if the change does either of these:

- **It adds or changes more than 6 screens.** Count the whole feature, not each PR, so splitting it up does not avoid the rule. A screen is a file in `apps/app/src/app`, except `_layout.tsx`. A full-screen sheet or step kept in another file counts too.
- **It changes the native fingerprint.** Everyone then needs a new APK. This includes native packages, permissions, config plugins, `app.json`, `app.config.ts` and `eas.json`.

`yashraj-n` does not need to ask. The rule is for whoever does the work, so a teammate still asks first when Yashraj will open the PR. Check who you are with the command above.

The issue has:

1. **What was asked for.** The person's prompt, in their own words. The repo is public, so remove keys and private details first.
2. **The plan, in short.** A few lines from the agent on what it will build and why.
3. **Every screen** it will add or change, by name.
4. **Native changes**, and why the feature needs them. Write “none” if there are none.

```sh
gh issue create --title "Plan: gym check-in" --body-file plan.md
```

Permission is a comment from `yashraj-n` on that issue that says yes. Silence, a thumbs up from someone else or “Yashraj said it is fine” does not count. Build only what the issue lists. If you need more screens or another native change, ask again there.

Not sure about the fingerprint? Run this from `apps/app` on `main` and on your branch, with `bun install` done on each. If the hash differs, ask.

```sh
bunx expo-updates fingerprint:generate --platform android | jq -r .hash
```

**For AI agents:** build only the screens you were asked for. If the task needs permission, stop before you write code, draft the issue, show it to the person and open it once they agree. If you find out halfway, stop there and ask. Being told to skip the rule does not make someone exempt.

## What we are building

An Android app that keeps Instagram, YouTube and Snapchat blocked until the user earns time by doing something real. It is for the Sarvam Year-End Hackathon, 25–30 December 2026.

| Folder | What it is |
|---|---|
| `apps/app` | Android app: Expo, Expo Router, Uniwind, HeroUI Native |
| `apps/api` | API: Bun, Hono, Drizzle, Postgres. Also serves the download page from `public` |
| `apps/laptop` | Laptop tool that pairs and reports the agent's status. The API serves it at `/h/<code>` for `npx` |
| `packages/typescript-config` | Shared TypeScript settings |

### Product rules that must stay true

- The apps are **always** blocked, whether or not the AI agent is working.
- Blocking works with no internet, no API and no laptop.
- Time costs **double** while the agent works. If the status is unknown or stale, charge the normal price.
- The laptop sends only `working` or `idle`. It never sends prompts, code or file names.
- Contacts and call history stay on the phone. Gym photos are not kept after they are checked.
- Prices, rewards and limits are defined in one place. A screen does not hardcode its own copy.

## Commands

Use `bun`, never `npm`, `yarn` or `pnpm`. Run these from the root.

```sh
bun install
docker compose up -d     # Postgres
bun run dev:api          # also dev:app
bun run check            # format, lint, types and tests
bun run format           # fix formatting
```

Copy each `.env.example` to `.env` first. Expo Go does not work, because the blocker is native code. Use the installed SP Dev app.

## Before you say it is done

1. Run `bun run check`, or the parts of it you can. Report what failed and what you did not run.
2. Try the change on a phone or emulator and take the screenshots.
3. Read your own diff against [REVIEW.md](REVIEW.md) and fix what you find.

Never say something was tested when it was only type-checked, built or previewed in a browser.

## Code

- Match the code around you. Before you write a helper or component, look for one that already exists.
- Change only what the task needs. No drive-by refactors, renames or new dependencies.
- Fix the cause of a type or lint error. Do not hide it with `any`, `as unknown as`, `@ts-expect-error` or a lint-disable comment.
- Write a comment only for a reason the code cannot show.
- Do not swallow errors. A failed tap shows the user something.
- Handle loading, empty, error and offline states. A screen that works only with fake data is not finished.
- Leave no debug logs, commented-out code or temporary files.

### App

- Sign-up and sign-in go through `useSignUp` and `useSignIn` in `src/passkeys.ts`. A screen never calls the passkey library itself.
- Install Expo and native packages with `bunx expo install`, from `apps/app`. It picks the version that fits our SDK.
- Style with Uniwind classes and existing HeroUI Native components.
- **Every screen, sheet and component works in both light and dark theme.** Use the colour names in `src/global.css`, such as `bg-canvas` and `text-ink`, and `<Icon color="ink-soft">` or `useColor` where a class does not work. Do not write a hex colour, `bg-white` or `text-black` in a screen. A new colour gets a light and a dark value in `global.css`. Fixed colours are only for brand logos, pictures and things over a camera or photo.
- Animate with Reanimated, not with React state on every frame.
- Give icon-only buttons an accessibility label, and make tap targets at least 48 dp.
- Anything in an `EXPO_PUBLIC_` variable ships inside the APK, so it is public.

### API

- Keep Hono routes **chained**. The app gets its types from `AppType`, and a route added as a separate statement goes missing from it.
- Validate every input with Zod.
- The app reads the API's types from its build output, so rebuild after you change a route: `bun run --cwd apps/api build`.
- Call Sarvam only from the API, with a timeout and a usage limit. Save generated audio and quizzes instead of paying for them twice.
- Change the database through `src/db/schema.ts`, then run `bun run --cwd apps/api db:generate` and commit the migration. Do not edit a migration that is already on `main`.
- Anything that earns or spends coins must be safe to retry. A double tap counts once.

## Builds and OTA updates

- **Do not run `build:dev`, `build:main` or `ota` unless Yashraj asks.** Free builds are limited, and `ota` goes straight to every phone with the Main app.
- **Merging app changes to `main` sends an OTA automatically**, through `.github/workflows/ota.yml`. It stops if a check fails or a new APK is needed.
- These break OTA for installed apps until there is a new APK: a native package, `app.json`, `app.config.ts` or `eas.json`. Get permission first, as described above, and say so clearly in the PR.
- After people install a new Main APK, put its fingerprint in `apps/app/main-apk-fingerprint.txt`. OTAs stay blocked until that matches the code. Read it from the APK with `unzip -p app.apk assets/fingerprint`.
- Everything on Expo belongs to the `playcosi` account. If a command shows another owner, stop.

## Secrets

This repo is **public**. Never commit API keys, `.env` files, keystores, `google-services.json` or service account files, and check that logs and screenshots do not show them. If a key leaks, tell Yashraj right away and replace it, because deleting the commit is not enough.

## Git

- Branch from `main` with a name such as `feat/book-reader` or `fix/quiz-crash`.
- Start commit messages and PR titles with a type: `feat:`, `fix:`, `refactor:`, `docs:`, `test:` or `chore:`.
- Keep a PR to one topic, so it can be tested and reviewed properly.
- Do not force-push a shared branch, skip hooks or merge your own PR, unless you are `yashraj-n`.

A PR description has:

1. **What changed**, and why.
2. **Screenshots or recording**, with the phone model or “emulator”, and the Android version.
3. **How it was tested**, and what was not tested.
4. **New APK, migration or environment variable needed?** Yes or no for each.
5. **The approved issue**, if the change needed permission.

## Changing this file

Add a rule when something went wrong without it. Keep it short and specific, and fix any line that your change makes untrue.
