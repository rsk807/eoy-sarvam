# Review rules

For anyone reviewing a pull request, person or AI agent. Authors check their own diff against this first. The rules in [AGENTS.md](AGENTS.md) apply too.

## 🚨 First: is there a screenshot?

Check this before you read any code.

1. **Who opened it?** Run `gh pr view <number> --json author -q .author.login`. Only `yashraj-n` is exempt.
2. **Does the description have at least one screenshot from a real Android phone or an Android emulator?** Browser previews, mockups and design exports do not count.
3. **Does it show the main change?** One or two are enough.

If any answer fails, **request changes and stop the review**. Do not ask for a recording, both themes, every screen or every state. Those are nice to have. You can reply with this:

> This PR needs a screenshot from an Android phone or emulator before it can be reviewed (see AGENTS.md). If you can't test on either, close this PR, leave the branch pushed and send Yashraj the link. Yashraj will test it and open the PR.

## 🚨 Second: did it need permission?

A change to more than 6 screens, or to the native fingerprint, needs an issue that `yashraj-n` approved. Until then the PR has to stay a draft. AGENTS.md says what counts.

1. **Who did the work?** Run `gh pr view <number> --json author,commits`. Skip this check only if it is `yashraj-n`'s own work. A teammate's commits still need permission when Yashraj opened the PR.
2. **Does it need permission?** Run `gh pr diff <number> --name-only`. Count the screens, and look for native changes.
3. **Is there an approved issue?** Run `gh issue view <number> --comments` and find the yes from `yashraj-n`.
4. **Does the PR match it?** Extra screens or native changes that the issue does not list were not approved.

If any answer fails, **stop the review**. Leave a draft as it is. Turn a full PR back into a draft with `gh pr ready <number> --undo` and request changes. You can reply with this:

> This PR changes more than 6 screens or needs a new APK, and I can't find an issue where Yashraj approved that (see AGENTS.md). I turned it into a draft until then. Please open one with the prompt, a short plan and the list of screens, or cut the PR down to what was approved.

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

- [ ] The author is `yashraj-n`, or there is a screenshot of the main change
- [ ] It is `yashraj-n`'s own work, it did not need permission, or it matches an issue that `yashraj-n` approved
- [ ] No open blockers or must-fix findings
- [ ] `bun run check` passes, or the PR says which parts were not run and why
- [ ] The PR says whether it needs a new APK, a migration or an environment variable
