<p align="center">
  <a href="https://dopify.antiroot.tech"><img src="docs/readme/hero.webp" width="100%" alt="Not yet. The cat shakes its head at Instagram, YouTube and Snapchat until 7 + 8 is solved. Then the picture turns green and says go on." /></a>
</p>

<h3 align="center">Dopify locks Instagram, YouTube and Snapchat until you do something real</h3>

<p align="center">
  <a href="https://github.com/yashraj-n/dopify/releases/latest/download/dopify.apk"><b>Download for Android</b></a> ·
  <a href="https://dopify.antiroot.tech">Website</a> ·
  <a href="#what-its-built-with">What it's built with</a> ·
  <a href="#run-it-yourself">Run it yourself</a>
</p>

## Dopify, explained by the cat

<img src="docs/readme/cat-no.webp" width="150" align="left" hspace="16" alt="The cat shaking its head" />

### Can I open Instagram?

No. Not YouTube or Snapchat either, or any other app you told me to watch.

Airplane mode won't help. I live on your phone, so I don't need the internet to say no.

<br clear="both" />

<img src="docs/readme/cat-asleep.webp" width="150" align="right" hspace="16" alt="The cat asleep" />

### What if it's an emergency?

You get **one free pass a day, for two minutes**. After that I'm asleep.

<br clear="both" />

<img src="docs/readme/cat-reading.webp" width="150" align="left" hspace="16" alt="The cat reading in big round glasses" />

### What do I have to do?

Something you'd be glad you did. **Read a chapter** for 2 Mind. **Drink some water** for 1 Health. **Work out** for 4 Strength. **Call home** for 1 Charisma.

To-dos and quick sums pay too.

<br clear="both" />

<img src="docs/readme/cat-headphones.webp" width="150" align="right" hspace="16" alt="The cat nodding along in headphones" />

### I'm waiting for Claude Code. Does that count?

Yes, and it pays **double**. Pair your laptop with one command, and everything real you do earns twice as much until your agent is done.

Your laptop tells me one word, `working` or `idle`. I never see your prompts, code or file names.

<br clear="both" />

<img src="docs/readme/cat-phone.webp" width="150" align="left" hspace="16" alt="The cat winking with a phone" />

### Why did my friend tell me to do ten squats?

They saw you're on a break. Do it and you each get a coin. **Skip it and you lose half your time.**

They never see which app you're in, and they see nothing at all until you turn it on.

<br clear="both" />

<img src="docs/readme/cat-chai.webp" width="150" align="right" hspace="16" alt="The cat in a turban with a glass of chai" />

### And then I can scroll?

Yes, for a few minutes. Bring your coins to my chai stall.

You can't pay with the same kind twice. I know what you were planning.

<br clear="both" />

## The chai stall

<p align="center">
  <img src="docs/readme/chai-stall.webp" width="100%" alt="The Dopify chai stall. The sign says closed, do something real first. Two coins drop on the counter, the cat pours a glass of chai, and the sign counts down five minutes of Instagram as the chai goes down." />
</p>

A break is a glass of chai. It only goes down while a locked app is open, and when the glass is empty, everything locks again.

<p align="center">
  <img src="docs/readme/menu.webp" width="100%" alt="Menu. Cutting chai, 5 minutes, any two kinds of coin. Full glass, 10 minutes, any three kinds. A break takes 2 Mind, 2 Health, 1 Strength or 1 Charisma." />
</p>

### We take four kinds of coin

| <img src="docs/readme/coin-mind.webp" width="80" alt="" /> | <img src="docs/readme/coin-health.webp" width="80" alt="" /> | <img src="docs/readme/coin-strength.webp" width="80" alt="" /> | <img src="docs/readme/coin-charisma.webp" width="80" alt="" /> |
| :-: | :-: | :-: | :-: |
| **Mind** | **Health** | **Strength** | **Charisma** |
| 2 for a chapter or its quiz, 1 to 4 for ten sums | 1 for a glass of water, up to six a day | 4 for a 20 minute workout | 1 for calling home for 3 minutes |

<details>
<summary><b>Every way to earn, with the daily limits</b></summary>

<br />

| Do this | Get this | Limit |
| :-- | :-- | :-- |
| Read or listen to a chapter | 2 Mind | |
| Pass the quiz after it, with 3 of 4 right | 2 Mind | |
| Solve ten quick sums | 1 to 4 Mind | 5 rounds a day |
| Drink a glass of water | 1 Health | 6 a day, 10 minutes apart |
| Finish a to-do and prove it with a photo | 2 Mind, Health or Strength, or 1 if it's late | 4 a day |
| Work out for 20 minutes and prove it with a photo | 4 Strength | Once a day |
| Call your family and talk for 3 minutes | 1 Charisma | 2 a day |
| Do a friend's challenge | 1 coin for each of you | 4 a day |
| Finish all three daily tasks | 2 Mind on top | Once a day |

</details>

### Regulars get more

- **A bonus every day.** Finish all three daily tasks and get 2 Mind on top.
- **A streak.** Do something real every day, and see where you and your friends stand.
- **Dress the cat.** It has a cupboard full of hats.

## On the phone

| <img src="docs/readme/home.webp" width="175" alt="Home" /> | <img src="docs/readme/tasks.webp" width="175" alt="Today's tasks" /> | <img src="docs/readme/library.webp" width="175" alt="The library" /> | <img src="docs/readme/locked.webp" width="175" alt="The lock screen: out for chai, Instagram is paused" /> |
| :-: | :-: | :-: | :-: |
| **Home** | **Tasks** | **61,000 books** | **Locked** |

The app, the books and the quizzes come in English, Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Odia, Malayalam and Punjabi. Friends' challenges are still only in English. The books come from [Project Gutenberg](https://www.gutenberg.org).

## What it's built with

| Part | Built with |
| :-- | :-- |
| **Android app**<br />[`apps/app`](apps/app) | Expo 58, React Native, Expo Router, Uniwind, HeroUI Native, Reanimated and Skia |
| **Blocker** | A native Android service, from `expo-app-blocker` with [our patch](patches). It sees which app is in front and covers the locked ones, with no internet |
| **API and website**<br />[`apps/api`](apps/api) | Bun, Hono, Zod, Drizzle and Postgres. WebSockets carry friends' challenges and speech for to-dos |
| **Laptop command**<br />[`apps/laptop`](apps/laptop) | One `npx` command that adds Claude Code hooks |
| **Updates** | EAS Update and GitHub Actions. A merge to `main` reaches installed apps on its own, unless it needs a new APK |

### What Sarvam does

All the AI in the app runs through [Sarvam](https://www.sarvam.ai), and only our API talks to it.

| Sarvam | What it does here |
| :-- | :-- |
| Bulbul v4 | Reads chapters aloud in eleven languages |
| Sarvam Translate | Translates the books and quizzes |
| Sarvam 105B | Writes a quiz for each chapter |
| Saaras v4 | Turns speech into to-dos while you talk, in any mix of languages |
| Document AI | Reads a PDF or a photo of an assignment, up to 10 pages, so it can become to-dos |
| GLM 5.3 and DeepSeek 4.1, on Token Factory | Write the to-dos, and what photo would prove them |
| Gemma 4 and GLM 5.3, on Token Factory | Check the photos, which we don't keep |
| [Token Factory](https://docs.sarvam.ai/api/token-factory) in [OpenCode](https://opencode.ai) | Helped us write the code for Dopify |

Audio, translations and quizzes are saved after the first time, so nobody waits or pays for the same chapter twice.

### How double coins work

<p align="center">
  <img src="docs/readme/laptop.webp" width="100%" alt="Your laptop's Claude Code hooks send one word, working or idle, to the API, which passes it to your phone." />
</p>

The app shows an `npx` command with a six-digit code. Run it on your laptop, which needs Node 20.11 or newer. It asks before it adds hooks to your Claude Code settings, and tells you how to undo it. If the laptop goes quiet for 15 minutes, coins go back to normal.

> [!IMPORTANT]
> One word leaves your laptop: `working` or `idle`. The API rejects a status report with anything else in it. Your contacts and call history never leave your phone.

## Run it yourself

You need [Bun](https://bun.sh) and Docker.

```sh
git clone https://github.com/yashraj-n/dopify.git && cd dopify
bun install
cp apps/api/.env.example apps/api/.env
docker compose up -d    # Postgres
bun run --cwd apps/api db:migrate
bun run dev:api         # http://localhost:3000
bun run check           # format, lint, types and tests
```

Port 3000 now has the API and the website. Audio, quizzes, translations and to-dos also need a `SARVAM_API_KEY` in `apps/api/.env`. Reading in English works without one.

<details>
<summary><b>Running the Android app</b></summary>

<br />

Copy `apps/app/.env.example` to `apps/app/.env`, set the API address in it and run `bun run dev:app`.

- Expo Go won't work, because the blocker is native code. You need our Dopify Dev build on the phone.
- Sign-up uses passkeys, and Android ties those to the deployed domain. You can't create an account against an API on your own computer.

</details>

Read [AGENTS.md](AGENTS.md) before you open a pull request. It needs a screenshot from a phone or an emulator.

<p align="center"><sub>Made for the Sarvam Year-End Hackathon 2026</sub></p>
