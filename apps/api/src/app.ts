import { zValidator } from "@hono/zod-validator";
import { and, eq, gt, lte, or } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import { z } from "zod";

import { announceFinish, getAgent, recordStatus } from "./agent";
import { ASSET_LINKS } from "./android-apps";
import { createAuth, endSession, findSession, signInResponse, signUpResponse } from "./auth";
import type { createBookshelf } from "./bookshelf";
import { GENRES } from "./catalogue";
import { IDEAS, IDEA_IDS, createChallenges } from "./challenges";
import { CLOTHES_LIST, buyClothes, getClothes } from "./clothes";
import { getDaily, payDailyBonus } from "./daily";
import type { Database } from "./db";
import { laptops, pairingCodes } from "./db/schema";
import { describeError } from "./describe-error";
import {
  AGENT_GAP_MS,
  COIN_PRICES,
  BOARDS,
  CALLS_PAID_DAILY,
  CALL_REWARD,
  CHALLENGE_REWARD,
  CURRENCIES,
  DOCUMENT_BYTES,
  DOCUMENT_TODOS,
  MATHS_LEVELS,
  MATHS_PROBLEMS,
  STUCK_REASONS,
  WATER_DAILY_CAP,
  WATER_WAIT_SECONDS,
  WORKING_MULTIPLIER,
  dayOf,
  isClothes,
  isMix,
  streakOf,
} from "./economy";
import {
  acceptFriend,
  askFriend,
  getFriends,
  getSharing,
  muteFriend,
  removeFriend,
  setSharing,
} from "./friends";
import { createGym } from "./gym";
import { ENGLISH, LANGUAGES } from "./languages";
import { packLaptopTool } from "./laptop-tool";
import type { Live } from "./live";
import { finishMaths, getMaths, startMaths } from "./maths";
import { getRanks } from "./ranks";
import { rateLimit } from "./rate-limit";
import {
  createLibrary,
  findChapter,
  finishChapter,
  listFirstChapters,
  openChapter,
  withinLimit,
} from "./reading";
import type { Ai } from "./sarvam";
import { clockTime } from "./todo-ai";
import { createTodos } from "./todos";
import { bearerToken, createPairingCode, createToken, hashToken } from "./tokens";
import {
  buyUnlock,
  countGlasses,
  countPaidCalls,
  findUnlock,
  getActiveDays,
  getBalances,
  getEarnedBetween,
  getRecentEarnings,
  getWaterWait,
  hasEmergencyPass,
  logCall,
  logWater,
  takeEmergencyPass,
} from "./wallet";
import { getWeek } from "./week";

/** Photos and documents are the only large things a phone sends. */
const PHOTO_PATH = /^\/(todos|challenges|gym)\/[^/]+\/photo$/;
const limitText = bodyLimit({ maxSize: 64 * 1024 });
const limitPhoto = bodyLimit({ maxSize: 2 * 1024 * 1024 });
const limitDocument = bodyLimit({ maxSize: DOCUMENT_BYTES });
const limitBody = (path: string) => {
  if (path === "/todos/document") {
    return limitDocument;
  }
  return PHOTO_PATH.test(path) ? limitPhoto : limitText;
};

const PAIRING_CODE_MS = 10 * 60_000;

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "Use 3 to 20 letters, numbers or underscores.");
const key = z.uuid();
const pairingCode = z.string().regex(/^\d{6}$/);
/** Installed apps from before there were translations send no language. */
const inLanguage = z.object({ language: z.enum(LANGUAGES).default(ENGLISH) });

const todoId = z.object({ id: z.uuid() });
const todoPicks = z.object({
  todos: z
    .array(todoId.extend({ due: z.iso.date() }))
    .min(1)
    .max(DOCUMENT_TODOS),
});
const todoWords = inLanguage.extend({ words: z.string().trim().min(1).max(500) });

const stuckOn = inLanguage.extend({ reason: z.enum(STUCK_REASONS) });

const sessionId = z.object({ id: z.uuid() });

const bookId = z.object({ id: z.coerce.number().int().positive().max(99_999_999) });

const TODO_STATUS = {
  not_found: 404,
  not_saved: 409,
  already_saved: 409,
  already_done: 409,
  no_step: 409,
  bad_due: 422,
  refused: 422,
  not_a_document: 422,
  unreadable: 422,
  locked: 422,
  daily_limit: 429,
} as const;

const GYM_STATUS = {
  not_found: 404,
  already_done: 409,
  over: 409,
  too_early: 409,
  no_log: 409,
  refused: 422,
  daily_limit: 429,
} as const;

const CHALLENGE_STATUS = {
  not_found: 404,
  not_on_break: 409,
  over: 409,
  refused: 422,
  daily_limit: 429,
  ai_limit: 429,
} as const;

const NOBODY_LIVE: Live = {
  findOnBreak: async () => new Set(),
  challenge: async () => false,
  endSoon: () => undefined,
  isConnected: () => false,
  agentFinished: () => undefined,
  agentStarted: () => undefined,
};

type Later = (ms: number, task: () => Promise<void>) => void;
/** A restart of the API forgets the task. */
const runLater: Later = (ms, task) => {
  setTimeout(() => {
    task().catch((error: unknown) => console.error("A delayed task failed:", describeError(error)));
  }, ms);
};

const reportBookError = (error: unknown) => {
  console.error("Could not get a book:", error instanceof Error ? error.message : error);
  return undefined;
};

const reportAiError = (error: unknown) => {
  console.error("Sarvam request failed:", describeError(error));
  return undefined;
};

type Options = {
  passkeyDomain: string;
  bookshelf: ReturnType<typeof createBookshelf>;
  ai?: Ai | undefined;
  /** The phones that are connected right now. */
  live?: Live;
  clock?: () => Date;
  later?: Later;
};

export const createApp = (
  db: Database,
  { passkeyDomain, bookshelf, ai, live = NOBODY_LIVE, clock = () => new Date(), later = runLater }: Options,
) => {
  const auth = createAuth(db, passkeyDomain);
  const library = createLibrary(db, ai);
  const todos = createTodos(db, ai);
  const gym = createGym(db, ai);
  const challenges = createChallenges(db, ai, live);
  const limitSignIn = rateLimit(30, clock);
  // A pairing code has six digits, so guessing has to be slow.
  const limitPairing = rateLimit(10, clock);

  const phone = createMiddleware<{
    Variables: { user: { id: string; username: string }; sessionId: string };
  }>(async (c, next) => {
    const token = bearerToken(c.req.header("Authorization"));
    const session = token ? await findSession(db, token, clock()) : undefined;
    if (!session) {
      return c.json({ error: "unauthorized" } as const, 401);
    }
    c.set("user", session.user);
    c.set("sessionId", session.id);
    return next();
  });

  const laptop = createMiddleware<{ Variables: { laptop: { id: string; userId: string } } }>(
    async (c, next) => {
      const token = bearerToken(c.req.header("Authorization"));
      const [found] = token
        ? await db
            .select({ id: laptops.id, userId: laptops.userId })
            .from(laptops)
            .where(eq(laptops.tokenHash, hashToken(token)))
        : [];
      if (!found) {
        return c.json({ error: "unauthorized" } as const, 401);
      }
      c.set("laptop", found);
      return next();
    },
  );

  // Keep routes chained: the mobile app gets its types from this value.
  return (
    new Hono()
      .use((c, next) => limitBody(c.req.path)(c, next))

      .get("/health", (c) => c.json({ ok: true }))

      .get("/.well-known/assetlinks.json", (c) => c.json(ASSET_LINKS))

      .post("/sign-up/start", limitSignIn, zValidator("json", z.object({ username })), async (c) => {
        const started = await auth.startSignUp(c.req.valid("json").username, clock());
        return started ? c.json(started, 200) : c.json({ error: "username_taken" } as const, 409);
      })

      .post(
        "/sign-up/finish",
        limitSignIn,
        zValidator("json", z.object({ challengeId: z.uuid(), response: signUpResponse })),
        async (c) => {
          const { challengeId, response } = c.req.valid("json");
          const result = await auth.finishSignUp(challengeId, response, clock());
          if (result.ok) {
            return c.json({ token: result.token }, 201);
          }
          return result.error === "username_taken"
            ? c.json({ error: result.error }, 409)
            : c.json({ error: result.error }, 401);
        },
      )

      .post("/sign-in/start", limitSignIn, async (c) => c.json(await auth.startSignIn(clock()), 200))

      .post(
        "/sign-in/finish",
        limitSignIn,
        zValidator("json", z.object({ challengeId: z.uuid(), response: signInResponse })),
        async (c) => {
          const { challengeId, response } = c.req.valid("json");
          const token = await auth.finishSignIn(challengeId, response, clock());
          return token ? c.json({ token }, 200) : c.json({ error: "refused" } as const, 401);
        },
      )

      .post("/sign-out", phone, async (c) => {
        await endSession(db, c.get("sessionId"));
        return c.json({ ok: true });
      })

      .get("/me", phone, async (c) => {
        const user = c.get("user");
        const now = clock();
        const [
          balances,
          glasses,
          waterWait,
          paidCalls,
          activeDays,
          recent,
          agent,
          emergencyPass,
          sharing,
          paired,
          clothes,
        ] = await Promise.all([
          getBalances(db, user.id),
          countGlasses(db, user.id, dayOf(now)),
          getWaterWait(db, user.id, now),
          countPaidCalls(db, user.id, dayOf(now)),
          getActiveDays(db, user.id),
          getRecentEarnings(db, user.id),
          getAgent(db, user.id, now),
          hasEmergencyPass(db, user.id, now),
          getSharing(db, user.id),
          db
            .select({ id: laptops.id, name: laptops.name })
            .from(laptops)
            .where(eq(laptops.userId, user.id))
            .orderBy(laptops.createdAt),
          getClothes(db, user.id),
        ]);
        const { lastSession, ...current } = agent;
        return c.json({
          username: user.username,
          balances,
          prices: COIN_PRICES,
          // Apps from before 29 December 2026 multiply the prices by this.
          priceMultiplier: 1,
          rewardMultiplier: current.working ? WORKING_MULTIPLIER : 1,
          sharing,
          water: { glasses, cap: WATER_DAILY_CAP, wait: { seconds: WATER_WAIT_SECONDS, left: waterWait } },
          calls: { reward: CALL_REWARD, paid: paidCalls, limit: CALLS_PAID_DAILY },
          streak: streakOf(activeDays, now),
          activeDays: activeDays.slice(0, 7),
          today: dayOf(now),
          recent,
          agent: current,
          recap: lastSession
            ? {
                laptop: lastSession.laptop,
                endedAt: lastSession.endedAt.toISOString(),
                seconds: lastSession.seconds,
                earned: await getEarnedBetween(db, user.id, lastSession.startedAt, lastSession.endedAt),
              }
            : null,
          emergencyPass,
          laptops: paired,
          clothes: { shop: CLOTHES_LIST, owned: clothes },
        });
      })

      .get("/daily", phone, async (c) => c.json(await getDaily(db, c.get("user").id, clock()), 200))

      .post("/daily/bonus", phone, async (c) => {
        const bonus = await payDailyBonus(db, c.get("user").id, clock());
        return bonus ? c.json(bonus, 200) : c.json({ error: "not_done" } as const, 409);
      })

      .get("/ranks", phone, zValidator("query", z.object({ by: z.enum(BOARDS) })), async (c) =>
        c.json(await getRanks(db, c.get("user").id, c.req.valid("query").by, clock())),
      )

      .get("/week", phone, async (c) => c.json(await getWeek(db, c.get("user").id, clock()), 200))

      .get("/friends", phone, async (c) => c.json(await getFriends(db, c.get("user").id, clock()), 200))

      .post("/friends", phone, zValidator("json", z.object({ username })), async (c) => {
        const user = c.get("user");
        const asked = c.req.valid("json").username;
        if (asked === user.username) {
          return c.json({ error: "yourself" } as const, 422);
        }
        const result = await withinLimit(db, user.id, "friend", clock(), () =>
          askFriend(db, user.id, asked, clock()),
        );
        if (result === "limit") {
          return c.json({ error: "daily_limit" } as const, 429);
        }
        return result ? c.json(result, 200) : c.json({ error: "not_found" } as const, 404);
      })

      .post("/friends/:username/accept", phone, zValidator("param", z.object({ username })), async (c) => {
        const accepted = await acceptFriend(db, c.get("user").id, c.req.valid("param").username, clock());
        return accepted ? c.json({ ok: true } as const, 200) : c.json({ error: "not_found" } as const, 404);
      })

      // Also declines a request, or takes back one that was sent.
      .delete("/friends/:username", phone, zValidator("param", z.object({ username })), async (c) => {
        await removeFriend(db, c.get("user").id, c.req.valid("param").username);
        return c.json({ ok: true } as const, 200);
      })

      // Apart from the list, because the phones need a few seconds to answer.
      .get("/friends/breaks", phone, async (c) => c.json(await challenges.getBreaks(c.get("user").id), 200))

      .put(
        "/friends/:username/mute",
        phone,
        zValidator("param", z.object({ username })),
        zValidator("json", z.object({ muted: z.boolean() })),
        async (c) => {
          const { username: friend } = c.req.valid("param");
          const muted = await muteFriend(db, c.get("user").id, friend, c.req.valid("json").muted);
          return muted ? c.json({ ok: true } as const, 200) : c.json({ error: "not_found" } as const, 404);
        },
      )

      .put("/sharing", phone, zValidator("json", z.object({ on: z.boolean() })), async (c) => {
        await setSharing(db, c.get("user").id, c.req.valid("json").on);
        return c.json({ ok: true } as const, 200);
      })

      .get("/challenges", phone, (c) => c.json({ ideas: IDEAS, reward: CHALLENGE_REWARD }, 200))

      .post(
        "/challenges",
        phone,
        zValidator(
          "json",
          z.union([
            z.strictObject({ key, username, idea: z.enum(IDEA_IDS) }),
            z.strictObject({ key, username, words: todoWords.shape.words }),
          ]),
        ),
        async (c) => {
          const result = await challenges
            .send(c.get("user"), c.req.valid("json"), clock())
            .catch(reportAiError);
          if (!result) {
            return c.json({ error: "ai_unavailable" } as const, 503);
          }
          return result.ok
            ? c.json({ title: result.title }, 200)
            : c.json(result.problem, CHALLENGE_STATUS[result.problem.error]);
        },
      )

      .get("/challenges/:id", phone, zValidator("param", todoId), async (c) => {
        const status = await challenges.getStatus(c.get("user").id, c.req.valid("param").id, clock());
        return status ? c.json({ status }, 200) : c.json({ error: "not_found" } as const, 404);
      })

      .post(
        "/challenges/:id/skip",
        phone,
        zValidator("param", todoId),
        // Whether the phone has so little time left that the break ends in a few seconds.
        zValidator("json", z.object({ ends: z.boolean() })),
        async (c) => {
          const { id } = c.req.valid("param");
          const status = await challenges.skip(c.get("user").id, id, c.req.valid("json").ends, clock());
          return status ? c.json({ status }, 200) : c.json({ error: "not_found" } as const, 404);
        },
      )

      // The photo is checked in memory. It is never saved or logged.
      .post("/challenges/:id/photo", phone, zValidator("param", todoId), async (c) => {
        const receivedAt = clock();
        const photo = Buffer.from(await c.req.arrayBuffer());
        if (photo[0] !== 0xff || photo[1] !== 0xd8) {
          return c.json({ error: "not_a_photo" } as const, 400);
        }
        const result = await challenges
          .prove(c.get("user").id, c.req.valid("param").id, photo, receivedAt)
          .catch(reportAiError);
        if (!result) {
          return c.json({ error: "ai_unavailable" } as const, 503);
        }
        return result.ok
          ? c.json(result.result, 200)
          : c.json({ error: result.error }, CHALLENGE_STATUS[result.error]);
      })

      .post("/water", phone, zValidator("json", z.object({ key })), async (c) => {
        const added = await logWater(db, c.get("user").id, c.req.valid("json").key, clock());
        return added ? c.json(added, 200) : c.json({ error: "too_soon" } as const, 429);
      })

      // Strict: who they called, when and for how long stays on the phone, so a request with more in it is refused.
      .post("/calls", phone, zValidator("json", z.strictObject({ key })), async (c) =>
        c.json(await logCall(db, c.get("user").id, c.req.valid("json").key, clock()), 200),
      )

      .post(
        "/unlocks",
        phone,
        zValidator(
          "json",
          z
            .object({
              key,
              minutes: z.union([z.literal(5), z.literal(10)]),
              coins: z.array(z.enum(CURRENCIES)),
              expectedCost: z.number().int().positive(),
            })
            .refine(({ minutes, coins }) => isMix(minutes, coins)),
        ),
        async (c) => {
          const result = await buyUnlock(db, c.get("user").id, c.req.valid("json"), clock());
          return result.ok ? c.json(result.unlock, 200) : c.json({ error: result.error }, 409);
        },
      )

      .post(
        "/clothes",
        phone,
        zValidator(
          "json",
          z.object({
            ids: z.array(z.string().refine(isClothes)).min(1).max(CLOTHES_LIST.length),
            expectedCost: z.number().int().nonnegative(),
          }),
        ),
        async (c) => {
          const result = await buyClothes(db, c.get("user").id, c.req.valid("json"), clock());
          return result.ok ? c.json({ owned: result.owned }, 200) : c.json({ error: result.error }, 409);
        },
      )

      .get("/unlocks/:key", phone, zValidator("param", z.object({ key })), async (c) => {
        const unlock = await findUnlock(db, c.get("user").id, c.req.valid("param").key);
        return unlock ? c.json(unlock, 200) : c.json({ error: "not_found" } as const, 404);
      })

      .post("/emergency-pass", phone, async (c) => {
        const pass = await takeEmergencyPass(db, c.get("user").id, clock());
        return pass ? c.json(pass, 200) : c.json({ error: "already_used" } as const, 409);
      })

      .get("/todos", phone, async (c) => c.json(await todos.list(c.get("user").id, clock()), 200))

      .post("/todos/drafts", phone, zValidator("json", todoWords), async (c) => {
        const result = await todos.draft(c.get("user").id, c.req.valid("json"), clock()).catch(reportAiError);
        if (!result) {
          return c.json({ error: "ai_unavailable" } as const, 503);
        }
        return result.ok
          ? c.json(result.draft, 200)
          : c.json(result.problem, TODO_STATUS[result.problem.error]);
      })

      .post("/todos/document", phone, zValidator("query", inLanguage), async (c) => {
        const receivedAt = clock();
        const file = Buffer.from(await c.req.arrayBuffer());
        const result = await todos
          .readDocument(c.get("user").id, file, c.req.valid("query").language, receivedAt)
          .catch(reportAiError);
        if (!result) {
          return c.json({ error: "ai_unavailable" } as const, 503);
        }
        return result.ok
          ? c.json(result.found, 200)
          : c.json(result.problem, TODO_STATUS[result.problem.error]);
      })

      .post("/todos/save", phone, zValidator("json", todoPicks), async (c) => {
        const error = await todos.save(c.get("user").id, c.req.valid("json").todos, clock());
        return error ? c.json({ error }, TODO_STATUS[error]) : c.json({ ok: true } as const, 200);
      })

      .post(
        "/todos/:id/change",
        phone,
        zValidator("param", todoId),
        zValidator("json", todoWords.extend({ time: clockTime.optional() })),
        async (c) => {
          const result = await todos
            .change(c.get("user").id, c.req.valid("param").id, c.req.valid("json"), clock())
            .catch(reportAiError);
          if (!result) {
            return c.json({ error: "ai_unavailable" } as const, 503);
          }
          return result.ok
            ? c.json(result.draft, 200)
            : c.json(result.problem, TODO_STATUS[result.problem.error]);
        },
      )

      .post(
        "/todos/:id/save",
        phone,
        zValidator("param", todoId),
        zValidator("json", z.object({ due: z.iso.date() })),
        async (c) => {
          const picked = [{ id: c.req.valid("param").id, due: c.req.valid("json").due }];
          const error = await todos.save(c.get("user").id, picked, clock());
          return error ? c.json({ error }, TODO_STATUS[error]) : c.json({ ok: true } as const, 200);
        },
      )

      .post(
        "/todos/:id/unstick",
        phone,
        zValidator("param", todoId),
        zValidator("json", stuckOn),
        async (c) => {
          const result = await todos
            .unstick(c.get("user").id, c.req.valid("param").id, c.req.valid("json"), clock())
            .catch(reportAiError);
          if (!result) {
            return c.json({ error: "ai_unavailable" } as const, 503);
          }
          return result.ok
            ? c.json(result.hint, 200)
            : c.json(result.problem, TODO_STATUS[result.problem.error]);
        },
      )

      .post(
        "/todos/:id/shrink",
        phone,
        zValidator("param", todoId),
        zValidator("json", inLanguage),
        async (c) => {
          const result = await todos.shrink(
            c.get("user").id,
            c.req.valid("param").id,
            c.req.valid("json").language,
          );
          return result.ok
            ? c.json({ proof: result.proof }, 200)
            : c.json(result.problem, TODO_STATUS[result.problem.error]);
        },
      )

      .delete("/todos/:id", phone, zValidator("param", todoId), async (c) => {
        const error = await todos.remove(c.get("user").id, c.req.valid("param").id);
        return error ? c.json({ error }, TODO_STATUS[error]) : c.json({ ok: true } as const, 200);
      })

      // The photo is checked in memory. It is never saved or logged.
      .post(
        "/todos/:id/photo",
        phone,
        zValidator("param", todoId),
        zValidator("query", inLanguage),
        async (c) => {
          const receivedAt = clock();
          const photo = Buffer.from(await c.req.arrayBuffer());
          if (photo[0] !== 0xff || photo[1] !== 0xd8) {
            return c.json({ error: "not_a_photo" } as const, 400);
          }
          const result = await todos
            .prove(
              c.get("user").id,
              c.req.valid("param").id,
              photo,
              c.req.valid("query").language,
              receivedAt,
            )
            .catch(reportAiError);
          if (!result) {
            return c.json({ error: "ai_unavailable" } as const, 503);
          }
          return result.ok
            ? c.json(result.result, 200)
            : c.json({ error: result.error }, TODO_STATUS[result.error]);
        },
      )

      .get("/gym", phone, async (c) => c.json(await gym.get(c.get("user").id, clock()), 200))

      .post("/gym", phone, async (c) => {
        const session = await gym.start(c.get("user").id, clock());
        return session ? c.json(session, 200) : c.json({ error: "paid_today" } as const, 409);
      })

      .delete("/gym/:id", phone, zValidator("param", sessionId), async (c) => {
        const error = await gym.end(c.get("user").id, c.req.valid("param").id);
        return error ? c.json({ error }, GYM_STATUS[error]) : c.json({ ok: true } as const, 200);
      })

      .post(
        "/gym/:id/log",
        phone,
        zValidator("param", sessionId),
        zValidator("json", todoWords),
        async (c) => {
          const result = await gym
            .log(c.get("user").id, c.req.valid("param").id, c.req.valid("json"), clock())
            .catch(reportAiError);
          if (!result) {
            return c.json({ error: "ai_unavailable" } as const, 503);
          }
          return result.ok
            ? c.json({ workout: result.workout }, 200)
            : c.json(result.problem, GYM_STATUS[result.problem.error]);
        },
      )

      // The photo is checked in memory. It is never saved or logged.
      .post(
        "/gym/:id/photo",
        phone,
        zValidator("param", sessionId),
        zValidator("query", inLanguage),
        async (c) => {
          const receivedAt = clock();
          const photo = Buffer.from(await c.req.arrayBuffer());
          if (photo[0] !== 0xff || photo[1] !== 0xd8) {
            return c.json({ error: "not_a_photo" } as const, 400);
          }
          const result = await gym
            .prove(
              c.get("user").id,
              c.req.valid("param").id,
              photo,
              c.req.valid("query").language,
              receivedAt,
            )
            .catch(reportAiError);
          if (!result) {
            return c.json({ error: "ai_unavailable" } as const, 503);
          }
          return result.ok
            ? c.json(result.result, 200)
            : c.json(result.problem, GYM_STATUS[result.problem.error]);
        },
      )

      .get("/maths", phone, async (c) => c.json(await getMaths(db, c.get("user").id, clock()), 200))

      .post(
        "/maths",
        phone,
        zValidator("json", z.object({ key, level: z.enum(MATHS_LEVELS) })),
        async (c) => {
          const round = await startMaths(db, c.get("user").id, c.req.valid("json"), clock());
          return round ? c.json(round, 200) : c.json({ error: "daily_limit" } as const, 429);
        },
      )

      .post(
        "/maths/:id/finish",
        phone,
        zValidator("param", z.object({ id: z.uuid() })),
        zValidator(
          "json",
          z.object({ answers: z.array(z.number().int().min(0).nullable()).length(MATHS_PROBLEMS) }),
        ),
        async (c) => {
          const receivedAt = clock();
          const { id } = c.req.valid("param");
          const result = await finishMaths(db, c.get("user").id, id, c.req.valid("json").answers, receivedAt);
          return result ? c.json(result, 200) : c.json({ error: "not_found" } as const, 404);
        },
      )

      .get("/shelf", phone, async (c) => c.json(await bookshelf.getShelf(c.get("user").id, clock())))

      .delete("/shelf/:id", phone, zValidator("param", bookId), async (c) => {
        await bookshelf.leaveBook(c.get("user").id, c.req.valid("param").id);
        return c.json({ ok: true } as const, 200);
      })

      .get(
        "/books",
        phone,
        zValidator(
          "query",
          z.object({
            genre: z.enum(GENRES).optional(),
            query: z.string().max(80).optional(),
            page: z.coerce.number().int().min(0).max(5000).default(0),
          }),
        ),
        async (c) => c.json(await bookshelf.browse(c.req.valid("query"))),
      )

      .get("/books/:id", phone, zValidator("param", bookId), async (c) => {
        const { id } = c.req.valid("param");
        const userId = c.get("user").id;
        const found = await bookshelf.findBook(id);
        if (!found) {
          return c.json({ error: "not_found" } as const, 404);
        }
        if (!found.ready) {
          const download = () => bookshelf.download(id, found.title);
          const result = await withinLimit(db, userId, "book", clock(), download).catch(reportBookError);
          if (result === "limit") {
            return c.json({ error: "daily_limit" } as const, 429);
          }
        }
        const book = await bookshelf.getBook(userId, id, clock());
        return book ? c.json(book, 200) : c.json({ error: "book_unavailable" } as const, 503);
      })

      .get("/books/:id/cover", phone, zValidator("param", bookId), async (c) => {
        const webp = await bookshelf.getCover(c.req.valid("param").id).catch(reportBookError);
        if (!webp) {
          return c.json({ error: "no_cover" } as const, 404);
        }
        return c.body(new Uint8Array(webp), 200, {
          "Content-Type": "image/webp",
          "Cache-Control": "private, max-age=2592000",
        });
      })

      .get("/chapters", phone, async (c) => c.json(await listFirstChapters(db, c.get("user").id, clock())))

      .get("/chapters/:id", phone, zValidator("query", inLanguage), async (c) => {
        const chapter = await findChapter(db, c.req.param("id"));
        if (!chapter) {
          return c.json({ error: "not_found" } as const, 404);
        }
        const userId = c.get("user").id;
        const { language } = c.req.valid("query");
        const text = await library.getText(userId, chapter, language, clock()).catch(reportAiError);
        if (text === "limit") {
          return c.json({ error: "daily_limit" } as const, 429);
        }
        if (!text) {
          return c.json({ error: "no_translation" } as const, 503);
        }
        // The reading clock starts here, so waiting for the translation does not count as reading.
        return c.json(await openChapter(db, userId, chapter, text, clock()), 200);
      })

      .post("/chapters/:id/finish", phone, async (c) => {
        const chapter = await findChapter(db, c.req.param("id"));
        if (!chapter) {
          return c.json({ error: "not_found" } as const, 404);
        }
        const result = await finishChapter(db, c.get("user").id, chapter, clock());
        return result.ok
          ? c.json({ earned: result.earned }, 200)
          : c.json({ error: "too_fast", secondsLeft: result.secondsLeft } as const, 409);
      })

      .get("/chapters/:id/audio/:part", phone, zValidator("query", inLanguage), async (c) => {
        const chapter = await findChapter(db, c.req.param("id"));
        const part = Number(c.req.param("part"));
        const mp3 = chapter
          ? await library
              .getAudio(c.get("user").id, chapter, c.req.valid("query").language, part, clock())
              .catch(reportAiError)
          : undefined;
        if (mp3 === "limit") {
          return c.json({ error: "daily_limit" } as const, 429);
        }
        if (!mp3) {
          return c.json({ error: "no_audio" } as const, 503);
        }
        return c.body(new Uint8Array(mp3), 200, {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "private, max-age=604800",
        });
      })

      .get("/chapters/:id/quiz", phone, zValidator("query", inLanguage), async (c) => {
        const chapter = await findChapter(db, c.req.param("id"));
        const quiz = chapter
          ? await library
              .getQuiz(c.get("user").id, chapter, c.req.valid("query").language, clock())
              .catch(reportAiError)
          : undefined;
        if (quiz === "limit") {
          return c.json({ error: "daily_limit" } as const, 429);
        }
        if (!quiz) {
          return c.json({ error: "no_quiz" } as const, 503);
        }
        // The answers stay on the server until the quiz is handed in.
        const questions = quiz.map(({ question, options }) => ({ question, options }));
        return c.json(questions, 200);
      })

      .post(
        "/chapters/:id/quiz",
        phone,
        zValidator("query", inLanguage),
        zValidator("json", z.object({ answers: z.array(z.number().int().min(0).max(3)).length(4) })),
        async (c) => {
          const chapter = await findChapter(db, c.req.param("id"));
          const { language } = c.req.valid("query");
          const { answers } = c.req.valid("json");
          const result = chapter
            ? await library.answerQuiz(c.get("user").id, chapter, language, answers, clock())
            : undefined;
          return result ? c.json(result, 200) : c.json({ error: "not_found" } as const, 404);
        },
      )

      .post("/pairing-codes", phone, async (c) => {
        const userId = c.get("user").id;
        const expiresAt = new Date(clock().getTime() + PAIRING_CODE_MS);
        // Old codes go too, so an expired one never blocks a new one.
        await db
          .delete(pairingCodes)
          .where(or(eq(pairingCodes.userId, userId), lte(pairingCodes.expiresAt, clock())));
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const [created] = await db
            .insert(pairingCodes)
            .values({ code: createPairingCode(), userId, expiresAt })
            .onConflictDoNothing()
            .returning({ code: pairingCodes.code });
          if (created) {
            return c.json({ code: created.code, expiresAt: expiresAt.toISOString() }, 201);
          }
        }
        return c.json({ error: "try_again" } as const, 503);
      })

      // `npx -y <this address>` downloads the laptop tool and pairs with the code.
      .get("/h/:code", zValidator("param", z.object({ code: pairingCode })), async (c) => {
        const api = passkeyDomain === "localhost" ? new URL(c.req.url).origin : `https://${passkeyDomain}`;
        const archive = await packLaptopTool(c.req.valid("param").code, api);
        return c.body(archive, 200, { "Content-Type": "application/gzip", "Cache-Control": "no-store" });
      })

      .post(
        "/laptops",
        limitPairing,
        zValidator("json", z.object({ code: pairingCode, name: z.string().trim().min(1).max(60) })),
        async (c) => {
          const { code, name } = c.req.valid("json");
          const token = createToken();
          const paired = await db.transaction(async (tx) => {
            // Deleting the code is what claims it, so it only works once.
            const [claimed] = await tx
              .delete(pairingCodes)
              .where(and(eq(pairingCodes.code, code), gt(pairingCodes.expiresAt, clock())))
              .returning({ userId: pairingCodes.userId });
            if (!claimed) {
              return false;
            }
            await tx.insert(laptops).values({ userId: claimed.userId, name, tokenHash: hashToken(token) });
            return true;
          });
          return paired ? c.json({ token }, 201) : c.json({ error: "invalid_code" } as const, 404);
        },
      )

      .delete("/laptops/:id", phone, zValidator("param", z.object({ id: z.uuid() })), async (c) => {
        await db
          .delete(laptops)
          .where(and(eq(laptops.id, c.req.valid("param").id), eq(laptops.userId, c.get("user").id)));
        return c.json({ ok: true });
      })

      .post(
        "/agent/status",
        laptop,
        // Strict: a laptop that sends anything more, such as prompt text, is refused.
        zValidator("json", z.strictObject({ status: z.enum(["working", "idle"]) })),
        async (c) => {
          const { userId } = c.get("laptop");
          const change = await recordStatus(db, c.get("laptop"), c.req.valid("json").status, clock());
          if (change?.type === "started") {
            live.agentStarted(userId);
          }
          if (change?.type === "finished") {
            // The laptop gives up after a few seconds, so it gets its answer now.
            later(AGENT_GAP_MS, () => announceFinish(db, live, userId, change, clock()));
          }
          return c.json({ ok: true });
        },
      )
  );
};

export type AppType = ReturnType<typeof createApp>;
