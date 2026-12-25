import { and, desc, eq, gt, isNull } from "drizzle-orm";

import type { Database } from "./db";
import { agentSessions, laptops } from "./db/schema";
import { AGENT_TIMEOUT_MS, dayOf } from "./economy";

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
  const finished = sessions.find((session) => !isRunning(session, now));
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

export const recordStatus = async (
  db: Database,
  laptop: { id: string; userId: string },
  status: "working" | "idle",
  now: Date,
) => {
  await db.transaction(async (tx) => {
    // Hooks can overlap. The lock stops two of them from opening two sessions.
    await tx.select({ id: laptops.id }).from(laptops).where(eq(laptops.id, laptop.id)).for("update");
    const open = await tx
      .select()
      .from(agentSessions)
      .where(and(eq(agentSessions.laptopId, laptop.id), isNull(agentSessions.endedAt)));

    let resumed = false;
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
      }
    }
    if (status === "working" && !resumed) {
      await tx
        .insert(agentSessions)
        .values({ userId: laptop.userId, laptopId: laptop.id, startedAt: now, lastSeenAt: now });
    }
  });
};
