import { and, asc, eq, gt, inArray, or } from "drizzle-orm";

import { statusOf } from "./challenges";
import type { Database } from "./db";
import { friendChallenges, friendRequests, friends, ledger, users } from "./db/schema";
import { CHALLENGES_DAILY, dayOf, streakOf } from "./economy";

/** Runs one change at a time for these two people. The order is fixed, so two changes never wait for each other. */
const withPair = <Value>(
  db: Database,
  userId: string,
  username: string,
  work: (tx: Database, otherId: string) => Promise<Value>,
) =>
  db.transaction(async (tx) => {
    const pair = await tx
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.id, userId), eq(users.username, username)))
      .orderBy(asc(users.id))
      .for("update");
    const other = pair.find(({ id }) => id !== userId);
    return other ? work(tx, other.id) : undefined;
  });

const request = (from: string, to: string) =>
  and(eq(friendRequests.userId, from), eq(friendRequests.toUserId, to));

const bothRequests = (one: string, other: string) => or(request(one, other), request(other, one));

const areFriends = async (tx: Database, userId: string, friendId: string) => {
  const found = await tx
    .select({ friendId: friends.friendId })
    .from(friends)
    .where(and(eq(friends.userId, userId), eq(friends.friendId, friendId)));
  return found.length > 0;
};

const hasRequest = async (tx: Database, from: string, to: string) => {
  const found = await tx
    .select({ userId: friendRequests.userId })
    .from(friendRequests)
    .where(request(from, to));
  return found.length > 0;
};

const connect = async (tx: Database, one: string, other: string, now: Date) => {
  await tx.delete(friendRequests).where(bothRequests(one, other));
  await tx.insert(friends).values([
    { userId: one, friendId: other, createdAt: now },
    { userId: other, friendId: one, createdAt: now },
  ]);
};

/** Asking someone who already asked you says yes to them. Undefined when nobody has that username. */
export const askFriend = (db: Database, userId: string, username: string, now: Date) =>
  withPair(db, userId, username, async (tx, otherId) => {
    if (await areFriends(tx, userId, otherId)) {
      return { friends: true };
    }
    if (await hasRequest(tx, otherId, userId)) {
      await connect(tx, userId, otherId, now);
      return { friends: true };
    }
    await tx
      .insert(friendRequests)
      .values({ userId, toUserId: otherId, createdAt: now })
      .onConflictDoNothing();
    return { friends: false };
  });

/** Returns whether they are friends now. */
export const acceptFriend = async (db: Database, userId: string, username: string, now: Date) =>
  (await withPair(db, userId, username, async (tx, otherId) => {
    if (await areFriends(tx, userId, otherId)) {
      return true;
    }
    if (!(await hasRequest(tx, otherId, userId))) {
      return false;
    }
    await connect(tx, userId, otherId, now);
    return true;
  })) ?? false;

/** Ends a friendship for both, or drops a request from either side. */
export const removeFriend = (db: Database, userId: string, username: string) =>
  withPair(db, userId, username, async (tx, otherId) => {
    await tx.delete(friendRequests).where(bothRequests(userId, otherId));
    await tx
      .delete(friends)
      .where(
        or(
          and(eq(friends.userId, userId), eq(friends.friendId, otherId)),
          and(eq(friends.userId, otherId), eq(friends.friendId, userId)),
        ),
      );
  });

const getStreaks = async (db: Database, userIds: Array<string>, now: Date) => {
  const rows = await db
    .selectDistinct({ userId: ledger.userId, day: ledger.day })
    .from(ledger)
    .where(and(inArray(ledger.userId, userIds), gt(ledger.amount, 0)));
  const days = Map.groupBy(rows, (row) => row.userId);
  return (userId: string) =>
    streakOf(
      (days.get(userId) ?? []).map(({ day }) => day),
      now,
    );
};

/** Returns whether there is such a friend. */
export const muteFriend = async (db: Database, userId: string, username: string, muted: boolean) =>
  (await withPair(db, userId, username, async (tx, friendId) => {
    const changed = await tx
      .update(friends)
      .set({ muted })
      .where(and(eq(friends.userId, userId), eq(friends.friendId, friendId)))
      .returning({ friendId: friends.friendId });
    return changed.length > 0;
  })) ?? false;

export const getSharing = async (db: Database, userId: string) => {
  const [found] = await db.select({ sharing: users.sharing }).from(users).where(eq(users.id, userId));
  return found?.sharing ?? false;
};

export const setSharing = async (db: Database, userId: string, sharing: boolean) => {
  await db.update(users).set({ sharing }).where(eq(users.id, userId));
};

/** Today's challenges from this user, by who got them, with the oldest first. */
const getSentToday = async (db: Database, userId: string, now: Date) =>
  Map.groupBy(
    await db
      .select({
        userId: friendChallenges.userId,
        day: friendChallenges.day,
        doneAt: friendChallenges.doneAt,
        skippedAt: friendChallenges.skippedAt,
      })
      .from(friendChallenges)
      .where(and(eq(friendChallenges.fromUserId, userId), eq(friendChallenges.day, dayOf(now))))
      .orderBy(asc(friendChallenges.createdAt)),
    (challenge) => challenge.userId,
  );

/** Someone who has not said yes yet shows up as a username and nothing else. */
export const getFriends = async (db: Database, userId: string, now: Date) => {
  const [accepted, received, sent, challenged, sharing] = await Promise.all([
    db
      .select({ id: users.id, username: users.username, muted: friends.muted })
      .from(friends)
      .innerJoin(users, eq(users.id, friends.friendId))
      .where(eq(friends.userId, userId))
      .orderBy(asc(users.username)),
    db
      .select({ username: users.username })
      .from(friendRequests)
      .innerJoin(users, eq(users.id, friendRequests.userId))
      .where(eq(friendRequests.toUserId, userId))
      .orderBy(asc(friendRequests.createdAt)),
    db
      .select({ username: users.username })
      .from(friendRequests)
      .innerJoin(users, eq(users.id, friendRequests.toUserId))
      .where(eq(friendRequests.userId, userId))
      .orderBy(asc(friendRequests.createdAt)),
    getSentToday(db, userId, now),
    getSharing(db, userId),
  ]);
  const streakFor = await getStreaks(
    db,
    accepted.map(({ id }) => id),
    now,
  );
  return {
    sharing,
    friends: accepted
      .map(({ id, username, muted }) => {
        const today = challenged.get(id) ?? [];
        const last = today.at(-1);
        return {
          username,
          streak: streakFor(id),
          muted,
          challengesLeft: Math.max(0, CHALLENGES_DAILY - today.length),
          /** How the last challenge that the user sent them today is going. */
          sent: last ? statusOf(last, now) : null,
        };
      })
      .toSorted((one, other) => other.streak - one.streak),
    requests: received.map(({ username }) => username),
    asked: sent.map(({ username }) => username),
  };
};
