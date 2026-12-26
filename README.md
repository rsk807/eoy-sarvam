<img src="apps/api/public/icon.svg" alt="" width="88" />

# Stop Procrastinating

An Android app that keeps Instagram, YouTube and Snapchat blocked until you earn time on them. You earn it by doing something real, like reading a chapter or drinking a glass of water.

If you use Claude Code, you can pair your laptop too. While Claude is working, scrolling costs double, because that is when most of us pick up the phone.

We are building it for the Sarvam Year-End Hackathon, 25–30 December 2026. It isn't finished, but you can [download the APK](https://github.com/yashraj-n/eoy-sarvam/releases/latest/download/stop-procrastinating.apk) and try it.

<p>
  <img src="docs/designs/blocked.png" alt="Block screen shown over Instagram, with buttons to buy time or go back to work" width="24%" />
  <img src="docs/designs/buy-time.png" alt="Choosing 5 or 10 minutes and which coins to pay with" width="24%" />
  <img src="docs/designs/earn.png" alt="List of ways to earn coins: water, reading, a quiz, the gym and calling family" width="24%" />
  <img src="docs/designs/reader.png" alt="Reading Pride and Prejudice, with a button to listen instead" width="24%" />
</p>

These are the designs, not screenshots. The app is built from them but doesn't match them everywhere yet.

Books can also be read and heard in 10 Indian languages. These two are screenshots from an Android phone:

<p>
  <img src="docs/screenshots/reader-bengali.png" alt="Alice's Adventures in Wonderland in Bengali, being read aloud" width="24%" />
  <img src="docs/screenshots/reader-marathi.png" alt="Alice's Adventures in Wonderland in Marathi, being read aloud" width="24%" />
</p>

## How it works

You earn four kinds of coins and spend them on 5 or 10 minutes. The clock only runs while a blocked app is open, and when it hits zero the block comes back.

| Coin     | How you earn it                                 | Price of 5 minutes | Working? |
| -------- | ----------------------------------------------- | ------------------ | -------- |
| Mind     | 2 for a chapter, 2 more for passing its quiz    | 4                  | Yes      |
|          | 1 to 4 for a round of quick maths, 5 a day      |                    | Yes      |
| Health   | 1 for a glass of water, up to 6 a day           | 3                  | Yes      |
| Strength | 4 for a gym session                             | 2                  | Not yet  |
| Charisma | 1 for a family call of 3 minutes or more        | 1                  | Not yet  |

Prices double while Claude is working. If the laptop goes quiet for 15 minutes, they go back to normal. There is also one free 2-minute emergency pass a day.

Sarvam does the AI parts: Bulbul reads the chapters aloud, Sarvam 105B writes the quizzes, and Sarvam Translate puts both into Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Odia, Malayalam and Punjabi.

The books come from [Project Gutenberg](https://www.gutenberg.org), about 61,000 of them in English. The API loads the catalogue once a week, and downloads a book the first time someone opens it. After that the book comes from our own database.

## Pairing a laptop

The app shows an `npx` command with a six-digit code in it. Run it on your laptop, which needs Node 20.11 or newer. It asks first, then adds hooks to your Claude Code settings.

Those hooks send one word, `working` or `idle`. They never send your prompts, code or file names, and the API rejects a status report with anything else in it. The command also prints how to undo everything.

## Running the code

You need [Bun](https://bun.sh) and Docker.

```sh
git clone https://github.com/yashraj-n/eoy-sarvam.git
cd eoy-sarvam
bun install

cp apps/api/.env.example apps/api/.env
docker compose up -d
bun run --cwd apps/api db:migrate
bun run dev:api
```

The API and the download page are now on http://localhost:3000. Reading works without a Sarvam key, but audio and quizzes need `SARVAM_API_KEY` in `apps/api/.env`.

For the app, copy `apps/app/.env.example` to `apps/app/.env`, set the API address in it and run `bun run dev:app`. Two things to know:

- Expo Go won't work, because the blocker is native code. You need our SP Dev build on the phone.
- Sign-up uses passkeys, and Android ties those to the deployed domain. You can't create an account against an API on your own computer.

`bun run check` runs the formatter, linter, type checks and tests.

| Folder        | What it is                                                      |
| ------------- | --------------------------------------------------------------- |
| `apps/app`    | The Android app, in Expo and React Native                       |
| `apps/api`    | The API and the download page: Bun, Hono, Drizzle and Postgres  |
| `apps/laptop` | The pairing command and the Claude Code hooks                   |

## Contributing

Read [AGENTS.md](AGENTS.md) first. The two big rules: a pull request needs screenshots from a phone or emulator, and big or native changes need an approved issue before you write code.
