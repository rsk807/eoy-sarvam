import { and, count, desc, eq, gt, gte, isNotNull, isNull } from "drizzle-orm";

import type { Database } from "./db";
import { agentSessions, laptops } from "./db/schema";
import {
  AGENT_ALERTS_DAILY,
  AGENT_ALERT_MIN_MS,
  AGENT_GAP_MS,
  AGENT_TIMEOUT_MS,
  WORKING_MULTIPLIER,
  dayOf,
  dayStartOf,
} from "./economy";
import type { Live } from "./live";
import { lockUser } from "./wallet";

const isRunning = (session: { endedAt: Date | null; lastSeenAt: Date }, now: Date) =>
  session.endedAt === null && now.getTime() - session.lastSeenAt.getTime() < AGENT_TIMEOUT_MS;

/** When the work stopped. A laptop that went silent stopped when it was last heard from. */
const stoppedAt = (session: { endedAt: Date | null; lastSeenAt: Date }, now: Date) =>
  isRunning(session, now) ? now : (session.endedAt ?? session.lastSeenAt);

export const isAgentWorking = async (db: Database, userId: string, now: Date) => {
  const running = await db
    .select({ id: agentSessions.id })
    .from(agentSessions)
    .where(
      and(
        eq(agentSessions.userId, userId),
        isNull(agentSessions.endedAt),
        gt(agentSessions.lastSeenAt, new Date(now.getTime() - AGENT_TIMEOUT_MS)),
      ),
    )
    .limit(1);
  return running.length > 0;
};

/** What a reward is multiplied by when it is paid now. */
export const getRewardMultiplier = async (db: Database, userId: string, now: Date) =>
  (await isAgentWorking(db, userId, now)) ? WORKING_MULTIPLIER : 1;

export const getAgent = async (db: Database, userId: string, now: Date) => {
  const sessions = await db
    .select({
      startedAt: agentSessions.startedAt,
      lastSeenAt: agentSessions.lastSeenAt,
      endedAt: agentSessions.endedAt,
      laptop: laptops.name,
    })
    .from(agentSessions)
    .innerJoin(laptops, eq(laptops.id, agentSessions.laptopId))
    .where(
      and(
        eq(agentSessions.userId, userId),
        gt(agentSessions.startedAt, new Date(now.getTime() - 48 * 60 * 60_000)),
      ),
    )
    .orderBy(desc(agentSessions.startedAt));

  const running = sessions.find((session) => isRunning(session, now));
  // The one that stopped last, which is also the one that the phone was told about.
  const [finished] = sessions
    .filter((session) => !isRunning(session, now))
    .toSorted((one, other) => stoppedAt(other, now).getTime() - stoppedAt(one, now).getTime());
  const secondsOf = (session: (typeof sessions)[number]) =>
    Math.round((stoppedAt(session, now).getTime() - session.startedAt.getTime()) / 1000);

  return {
    working: running !== undefined,
    laptop: running?.laptop ?? null,
    since: running?.startedAt.toISOString() ?? null,
    secondsToday: sessions
      .filter((session) => dayOf(session.startedAt) === dayOf(now))
      .reduce((total, session) => total + secondsOf(session), 0),
    lastSession: finished
      ? {
          laptop: finished.laptop,
          startedAt: finished.startedAt,
          endedAt: stoppedAt(finished, now),
          seconds: secondsOf(finished),
        }
      : null,
  };
};

/** What a report changed. Most of them only say that the work goes on. */
type Change = { type: "started" } | { type: "finished"; sessionId: string; endedAt: Date } | undefined;

export const recordStatus = (
  db: Database,
  laptop: { id: string; userId: string },
  status: "working" | "idle",
  now: Date,
) =>
  db.transaction(async (tx): Promise<Change> => {
    // Hooks can overlap. The lock stops two of them from opening two sessions.
    await tx.select({ id: laptops.id }).from(laptops).where(eq(laptops.id, laptop.id)).for("update");
    const open = await tx
      .select()
      .from(agentSessions)
      .where(and(eq(agentSessions.laptopId, laptop.id), isNull(agentSessions.endedAt)));

    let resumed = false;
    let change: Change;
    for (const session of open) {
      const running = isRunning(session, now);
      if (status === "working" && running) {
        resumed = true;
        await tx.update(agentSessions).set({ lastSeenAt: now }).where(eq(agentSessions.id, session.id));
      } else {
        await tx
          .update(agentSessions)
          .set({ endedAt: running ? now : session.lastSeenAt })
          .where(eq(agentSessions.id, session.id));
        if (running) {
          change = { type: "finished", sessionId: session.id, endedAt: now };
        }
      }
    }
    if (status === "idle" || resumed) {
      return change;
    }

    // Two agents on one laptop share a run, and the first to stop ends it while the other still works.
    const [paused] = await tx
      .select({ id: agentSessions.id })
      .from(agentSessions)
      .where(
        and(
          eq(agentSessions.laptopId, laptop.id),
          gt(agentSessions.endedAt, new Date(now.getTime() - AGENT_GAP_MS)),
        ),
      )
      .orderBy(desc(agentSessions.endedAt))
      .limit(1);
    if (paused) {
      await tx
        .update(agentSessions)
        .set({ endedAt: null, lastSeenAt: now })
        .where(eq(agentSessions.id, paused.id));
    } else {
      await tx
        .insert(agentSessions)
        .values({ userId: laptop.userId, laptopId: laptop.id, startedAt: now, lastSeenAt: now });
    }
    return { type: "started" };
  });

/** Tells the phone that a run is over, if that is still true and worth an alert. Call it once the gap has passed. */
export const announceFinish = async (
  db: Database,
  live: Live,
  userId: string,
  { sessionId, endedAt }: { sessionId: string; endedAt: Date },
  now: Date,
) => {
  if (!live.isConnected(userId)) {
    return;
  }
  const run = await db.transaction(async (tx) => {
    // Two runs can end together, and both would count the same alerts of today.
    await lockUser(tx, userId);
    if (await isAgentWorking(tx, userId, now)) {
      return undefined;
    }
    const [last] = await tx
      .select()
      .from(agentSessions)
      .where(and(eq(agentSessions.userId, userId), isNotNull(agentSessions.endedAt)))
      .orderBy(desc(agentSessions.endedAt))
      .limit(1);
    // Another laptop stopped later, or this run went on and stopped again. That stop has its own turn.
    if (last?.id !== sessionId || last.endedAt?.getTime() !== endedAt.getTime()) {
      return undefined;
    }
    const length = endedAt.getTime() - last.startedAt.getTime();
    const [today] = await tx
      .select({ alerts: count() })
      .from(agentSessions)
      .where(and(eq(agentSessions.userId, userId), gte(agentSessions.alertedAt, dayStartOf(now))));
    if (length < AGENT_ALERT_MIN_MS || (today?.alerts ?? 0) >= AGENT_ALERTS_DAILY) {
      return undefined;
    }
    const claimed = await tx
      .update(agentSessions)
      .set({ alertedAt: now })
      .where(and(eq(agentSessions.id, sessionId), isNull(agentSessions.alertedAt)))
      .returning({ id: agentSessions.id });
    return claimed.length > 0
      ? { id: sessionId, seconds: Math.round(length / 1000), endedAt: endedAt.toISOString() }
      : undefined;
  });
  if (run) {
    live.agentFinished(userId, run);
  }
};
