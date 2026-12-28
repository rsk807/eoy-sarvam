<p align="center">
  <img src="docs/readme/banner.webp" alt="Dopify: earn your scroll. A waving cat in a green scarf sits on a phone where Instagram, YouTube and Snapchat are locked." width="100%" />
</p>

<h3 align="center">Instagram, YouTube and Snapchat stay locked until you do something real.</h3>

<p align="center">
  Read a chapter, drink some water or finish a task. That earns coins, and coins buy a few minutes of scrolling.
</p>

<p align="center">
  <a href="https://github.com/yashraj-n/dopify/releases/latest/download/stop-procrastinating.apk"><img src="docs/readme/download.webp" alt="Download for Android" height="48" /></a>
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#in-your-language">Languages</a> ·
  <a href="#double-price-while-claude-works">With Claude</a> ·
  <a href="#run-it-yourself">Run it yourself</a>
</p>

> [!NOTE]
> **Dopify is a work in progress.** We are building it for the Sarvam Year-End Hackathon, 25–30 December 2026, and it changes every day. It used to be called Stop Procrastinating. Apps installed before 28 December 2026 still have that name and the old icon until you install the new APK.

## How it works

<table>
  <tr>
    <td width="25%"><img src="docs/readme/locked.webp" alt="Lock screen: 3 apps are paused, not yet, do something real to earn a break" /></td>
    <td width="25%"><img src="docs/readme/library.webp" alt="Library with The Adventures of Sherlock Holmes ready to resume" /></td>
    <td width="25%"><img src="docs/readme/buy-time.webp" alt="Buying 5 minutes with 4 Mind coins" /></td>
    <td width="25%"><img src="docs/readme/challenge.webp" alt="A friend's challenge during a break: roll out a mat and stretch, or skip and lose 5 minutes" /></td>
  </tr>
  <tr>
    <td valign="top"><b>1. You open Instagram</b><br />It's locked, even with no internet.</td>
    <td valign="top"><b>2. You do something real</b><br />Finish a chapter and get 2 Mind coins.</td>
    <td valign="top"><b>3. You buy a few minutes</b><br />The clock only runs while a locked app is open.</td>
    <td valign="top"><b>4. A friend crashes your break</b><br />Do their challenge, or lose half your time.</td>
  </tr>
</table>

At zero, everything locks again. There is one free 2-minute emergency pass a day. The screenshots on this page are from real phones, cropped to fit.

### What pays

| Do this | Get this | Limit |
| :-- | :-- | :-- |
| Read or listen to a chapter | 2 Mind | |
| Pass the quiz after it | 2 Mind | |
| Solve ten quick sums | 1 to 4 Mind | 5 rounds a day |
| Drink a glass of water | 1 Health | 6 a day |
| Finish a to-do and prove it with a photo | 2 Mind, Health or Strength, or 1 if it's late | 4 a day |
| Do a friend's challenge | 1 coin for each of you | 4 a day |
| Work out for 20 minutes, at the gym or at home, and prove it with a photo | 4 Strength | Once a day |
| Call your family and talk for 3 minutes | 1 Charisma | 2 a day |
| Finish all three daily tasks | 2 Mind on top | Once a day |

### What a break costs

| <img src="docs/readme/coin-mind.svg" alt="" width="36" /><br />Mind | <img src="docs/readme/coin-health.svg" alt="" width="36" /><br />Health | <img src="docs/readme/coin-strength.svg" alt="" width="36" /><br />Strength | <img src="docs/readme/coin-charisma.svg" alt="" width="36" /><br />Charisma |
| :-: | :-: | :-: | :-: |
| **2** | **2** | **1** | **1** |

A break is a glass of chai. Five minutes takes **two different coins**, such as 2 Mind and 1 Charisma, and ten minutes takes **three**. No coin counts twice, so nobody can read or drink their way through the whole day. There are also streaks and a leaderboard. Friends can see that you're on a break only if you turn that on, and never which app you're in.

## In your language

<table>
  <tr>
    <td width="25%"><img src="docs/readme/hindi.webp" alt="Welcome screen in Hindi" /></td>
    <td width="25%"><img src="docs/readme/marathi.webp" alt="Welcome screen in Marathi" /></td>
    <td width="25%"><img src="docs/readme/bengali.webp" alt="Welcome screen in Bengali" /></td>
    <td width="25%"><img src="docs/readme/hindi-buy-time.webp" alt="Buying time in Hindi" /></td>
  </tr>
</table>

The app, the books and the quizzes work in English, Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Odia, Malayalam and Punjabi. The Friends and challenge screens are still only in English.

There are about 61,000 books, all from [Project Gutenberg](https://www.gutenberg.org). The AI runs on [Sarvam](https://www.sarvam.ai):

| Model | What it does here |
| :-- | :-- |
| Bulbul | Reads chapters aloud |
| Sarvam Translate | Translates books and quizzes |
| Sarvam 105B | Writes the quizzes |
| Saaras | Turns speech into to-dos, in any mix of languages |
| GLM and Gemma, on Sarvam's API | Write the to-dos and check the photos, which we don't keep |

## Double price while Claude works

Waiting for an agent is when most of us pick up the phone. Pair your laptop, and scrolling costs double until Claude Code is done. If the laptop goes quiet for 15 minutes, prices go back to normal.

The app shows an `npx` command with a six-digit code. Run it on your laptop, which needs Node 20.11 or newer. It asks before it adds hooks to your Claude Code settings, and tells you how to undo it.

**One word leaves your laptop: `working` or `idle`.** Never your prompts, code or file names. The API rejects a status report with anything else in it.

## Run it yourself

You need [Bun](https://bun.sh) and Docker.

```sh
git clone https://github.com/yashraj-n/dopify.git
cd dopify
bun install

cp apps/api/.env.example apps/api/.env
docker compose up -d
bun run --cwd apps/api db:migrate
bun run dev:api
```

The API and the landing page are now on http://localhost:3000. Audio, quizzes, translations and to-dos need a `SARVAM_API_KEY` in `apps/api/.env`. Reading in English works without one.

<details>
<summary><b>Running the Android app</b></summary>

<br />

Copy `apps/app/.env.example` to `apps/app/.env`, set the API address in it and run `bun run dev:app`.

- Expo Go won't work, because the blocker is native code. You need our Dopify Dev build on the phone.
- Sign-up uses passkeys, and Android ties those to the deployed domain. You can't create an account against an API on your own computer.

</details>

| Folder | What's inside |
| :-- | :-- |
| [`apps/app`](apps/app) | The Android app, in Expo and React Native |
| [`apps/api`](apps/api) | The API and the landing page: Bun, Hono, Drizzle and Postgres |
| [`apps/laptop`](apps/laptop) | The pairing command and the Claude Code hooks |

`bun run check` runs the formatter, linter, type checks and tests.

## Contributing

Read [AGENTS.md](AGENTS.md) first. A pull request needs a screenshot from a phone or emulator, and big or native changes stay a draft until Yashraj says yes on their issue.
