# Review rules

For anyone reviewing a pull request, person or AI agent. Authors check their own diff against this first. The rules in [AGENTS.md](AGENTS.md) apply too.

## 🚨 First: are there screenshots?

Check this before you read any code.

1. **Who opened it?** Run `gh pr view <number> --json author -q .author.login`. Only `yashraj-n` is exempt.
2. **Does the description have screenshots from a real Android phone or an Android emulator?** Browser previews, mockups and design exports do not count.
3. **Do they show this change?** They must cover each changed screen in its current version. Blocking, permissions, timers and animations need a recording.

If any answer fails, **request changes and stop the review**. Good code, passing tests and a small diff do not make up for it. You can reply with this:

> This PR needs screenshots from an Android phone or emulator before it can be reviewed (see AGENTS.md). If you can't test on either, close this PR, leave the branch pushed and send Yashraj the link. Yashraj will test it and open the PR.

## Blockers

Do not merge a change that does one of these:

1. **Weakens blocking.** The apps can be opened without earning time, or blocking now needs the internet, the API or the laptop.
2. **Leaks a secret.** A key is in the code, an `EXPO_PUBLIC_` variable, a log or a screenshot. The app calls Sarvam directly.
3. **Leaks private data.** Prompts, code or file names leave the laptop. Contacts or call history leave the phone. Gym photos are kept.
4. **Gets coins wrong.** A retry or double tap counts twice, a balance can go below zero, or the user pays a different price from the one shown.
5. **Trusts the client.** An API route skips validation, or lets one user read or change another user's data.
6. **Loses data.** A migration drops or rewrites data without saying so, or edits a migration already on `main`.
7. **Breaks OTA silently.** It changes a native package, `app.json`, `app.config.ts` or `eas.json`, and the PR does not say a new APK is needed.
8. **Claims a test that did not happen.** The description says it works on a phone or emulator, but the evidence does not show that.

## Must fix

1. A loading, empty, error or offline state is missing, or the screen works only with fake data.
2. An error is swallowed, or a failed tap shows nothing.
3. A Sarvam call has no timeout or usage limit, or pays again for something already generated.
4. A price, reward or limit is hardcoded in a second place.
5. It repeats a helper or component that already exists.
6. `any`, `as unknown as`, `@ts-expect-error` or a lint-disable comment hides a problem.
7. A test was deleted, skipped or weakened, or a new test cannot fail.
8. Coins, prices, unlock time or pairing changed without a test.
9. A listener, timer or subscription is never cleaned up.
10. It includes unrelated refactors, renames or dependencies.
11. It makes a line in `AGENTS.md` or the README untrue and does not fix it.

## How to write a finding

- Say what breaks, when it happens and where, with the file and line. If you cannot name the failure, leave it out.
- Mark it **Blocker**, **Must fix** or **Nit**, most serious first.
- Check a suspicion against the code before you report it. If you are still unsure, ask a question instead.
- Skip formatting, import order and anything else `bun run check` already reports.
- If you find nothing, say so. Do not invent findings.

## Before you approve

- [ ] The author is `yashraj-n`, or the screenshots cover every changed screen
- [ ] No open blockers or must-fix findings
- [ ] `bun run check` passes, or the PR says which parts were not run and why
- [ ] The PR says whether it needs a new APK, a migration or an environment variable
