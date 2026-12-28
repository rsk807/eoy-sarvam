import type { Server } from "bun";
import { z } from "zod";

import { findSession } from "./auth";
import type { Database } from "./db";
import { LAST_SECONDS } from "./economy";
import type { TODO_CURRENCIES } from "./economy";
import type { Connection, Phone } from "./socket";
import { bearerToken } from "./tokens";

export type LiveChallenge = {
  id: string;
  /** The sender's username. */
  from: string;
  title: string;
  proof: string;
  currency: (typeof TODO_CURRENCIES)[number];
  reward: number;
  /** What is left after skipping, when half of the break is under a minute. */
  lastSeconds: number;
};

/** A finished run of the agent. It leaves out the laptop's name, because the lock screen shows the alert. */
export type FinishedRun = { id: string; seconds: number; endedAt: string };

export type Live = {
  /** The people whose break is running right now. */
  findOnBreak: (userIds: Array<string>) => Promise<Set<string>>;
  /** Interrupts a break. False when no phone took it. */
  challenge: (userId: string, challenge: LiveChallenge) => Promise<boolean>;
  /** Ends a break after the last few seconds. */
  endSoon: (userId: string) => void;
  isConnected: (userId: string) => boolean;
  agentFinished: (userId: string, run: FinishedRun) => void;
  /** Takes back what `agentFinished` said, because everything pays double again. */
  agentStarted: (userId: string) => void;
};

const TIMES = {
  /** How long a phone may take to answer. */
  answerMs: 3000,
  /** Between two looks at the time left. The phone counts it down twice a second. */
  betweenMs: 1600,
  lastMs: LAST_SECONDS * 1000,
  /** Several friends can look at the same time without waking the phone for each of them. */
  cacheMs: 5000,
};

const answerSchema = z.object({
  id: z.number(),
  seconds: z.number().optional(),
  ok: z.boolean().optional(),
});
type Answer = z.infer<typeof answerSchema>;

const readAnswer = (message: string | Buffer) => {
  try {
    return answerSchema.safeParse(JSON.parse(String(message))).data;
  } catch {
    return undefined;
  }
};

/**
 * Keeps phones connected, of people who share their breaks or paired a laptop. Being connected does not mean sharing,
 * so check that before a friend hears anything. In memory, so the API has to run as one instance.
 */
export const createLive = (
  db: Database,
  clock: () => Date = () => new Date(),
  { answerMs, betweenMs, lastMs, cacheMs } = TIMES,
) => {
  const phones = new Map<string, Set<Phone>>();
  const waiting = new Map<number, (answer: Answer) => void>();
  const seen = new Map<string, { until: number; onBreak: Promise<boolean> }>();
  let lastId = 0;

  const phonesOf = (userId: string) => [...(phones.get(userId) ?? [])];
  const tell = (userId: string, message: object) => {
    for (const phone of phonesOf(userId)) {
      phone.send(JSON.stringify(message));
    }
  };

  const connectionFor = (userId: string): Connection => {
    let connected: Phone | undefined;
    return {
      open: (phone) => {
        connected = phone;
        phones.set(userId, (phones.get(userId) ?? new Set()).add(phone));
      },
      message: (_phone, message) => {
        const answer = readAnswer(message);
        if (answer) {
          waiting.get(answer.id)?.(answer);
        }
      },
      close: () => {
        const own = phones.get(userId);
        if (connected) {
          own?.delete(connected);
        }
        if (own?.size === 0) {
          phones.delete(userId);
        }
      },
    };
  };

  /** Undefined when the phone does not answer in time. */
  const ask = async (phone: Phone, message: object) => {
    lastId += 1;
    const id = lastId;
    const { promise, resolve } = Promise.withResolvers<Answer | undefined>();
    waiting.set(id, resolve);
    const timer = setTimeout(() => resolve(undefined), answerMs);
    phone.send(JSON.stringify({ ...message, id }));
    const answer = await promise;
    clearTimeout(timer);
    waiting.delete(id);
    return answer;
  };

  /** The time left only goes down while a blocked app is open. It stays here, and friends only hear yes or no. */
  const isCountingDown = async (phone: Phone) => {
    const first = (await ask(phone, { type: "left" }))?.seconds ?? 0;
    if (first <= 0) {
      return false;
    }
    await Bun.sleep(betweenMs);
    const second = (await ask(phone, { type: "left" }))?.seconds;
    return second !== undefined && second < first;
  };

  const isOnBreak = (userId: string) => {
    const now = Date.now();
    const known = seen.get(userId);
    if (known && known.until > now) {
      return known.onBreak;
    }
    const onBreak = Promise.all(phonesOf(userId).map(isCountingDown)).then((all) => all.includes(true));
    seen.set(userId, { until: now + cacheMs, onBreak });
    return onBreak;
  };

  return {
    /** Returns nothing once the phone is connected. */
    connect: async (request: Request, server: Server<Connection>) => {
      const token = bearerToken(request.headers.get("Authorization") ?? undefined);
      const session = token ? await findSession(db, token, clock()) : undefined;
      if (!session) {
        return Response.json({ error: "unauthorized" }, { status: 401 });
      }
      return server.upgrade(request, { data: connectionFor(session.user.id) })
        ? undefined
        : Response.json({ error: "not_a_websocket" }, { status: 426 });
    },

    findOnBreak: async (userIds: Array<string>) => {
      const found = await Promise.all(
        userIds.map(async (id) => (phones.has(id) && (await isOnBreak(id)) ? [id] : [])),
      );
      return new Set(found.flat());
    },

    challenge: async (userId: string, challenge: LiveChallenge) => {
      const answers = await Promise.all(
        phonesOf(userId).map((phone) => ask(phone, { type: "challenge", challenge })),
      );
      // Whatever we knew about this break is out of date.
      seen.delete(userId);
      return answers.some((answer) => answer?.ok === true);
    },

    endSoon: (userId: string) => {
      setTimeout(() => tell(userId, { type: "end" }), lastMs);
    },

    isConnected: (userId: string) => phones.has(userId),
    agentFinished: (userId: string, run: FinishedRun) => tell(userId, { type: "agentFinished", run }),
    agentStarted: (userId: string) => tell(userId, { type: "agentStarted" }),
  } satisfies Live & { connect: unknown };
};
