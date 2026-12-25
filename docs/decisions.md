# Decisions

Where the build differs from the requirements document of 23 December 2026, and why. They were accepted on 25 December, before the code was written. Yashraj has agreed to them.

## Apps are always blocked, and cost double while the agent works

The first plan blocked apps only while the agent worked. That depends on the phone hearing about every start and stop. Android can delay background messages, so a missed one would leave the phone blocked or open at the wrong time. Now blocking never depends on the network. A late update only affects the price, and the server checks the price again at the moment of buying.

The Stitch design still says that apps unlock when the agent finishes. The app's text follows this decision instead.

## A username and a fingerprint, without passkeys

Passkeys need a fixed domain, a file listing every signing key, and a native package that is not in the build. Instead, the server gives the phone a random token at sign-up. The phone keeps it in secure storage and asks for a fingerprint when the app opens. The server stores only a hash.

**What we give up:** an account cannot move to a new phone, and signing out loses it. The app says so in both places.

## Postgres only

The agent's status is a row with a "last heard from" time. After 15 silent minutes it counts as idle, so a crashed laptop cannot keep prices doubled. That needs no Redis, no delayed jobs and no push messages.

## A Bun command for pairing

The phone shows a six-digit code, and the user runs one command on the laptop, as in the design. Everyone on the team already has Bun, and the hooks need a command to call in any case. The Rust window in `apps/pairer` is untouched and could call the same API later.

## How coins stay honest

- Every coin earned or spent is a row in `ledger`. A balance is the sum of its rows.
- The phone gives each action its own key, so a retry or a double tap counts once.
- A purchase locks the user's row, so two purchases cannot spend the same coins.
- The phone sends the price it showed. If the price has changed, the server refuses instead of charging more.
- The phone remembers a purchase until its minutes are added. If the app closes in between, it finishes the job at the next start.
- Days follow Indian time, for daily limits and for streaks.

## How quizzes stay fair

Our first version asked Sarvam 105B for four options and the position of the right one. It often gave the wrong position, so correct answers were marked wrong. Now it gives the right answer in words, and the server shuffles the options. A second request answers the quiz without being told what is right, and a question is dropped unless exactly one option holds up.

A chapter only pays if it was open long enough for a very fast reader to finish it.

## Known limits

- With two agents running, the first one to finish reports `idle`. The next tool call from the other one corrects it within about a minute.
- Water cannot be checked, so only six glasses a day earn Health.
- There is no limit yet on sign-ups or on pairing attempts. Add one before a public launch.
