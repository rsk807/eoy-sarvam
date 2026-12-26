import { and, asc, eq, gt, inArray, or } from "drizzle-orm";

import type { Database } from "./db";
import { friendRequests, friends, ledger, users } from "./db/schema";
import { streakOf } from "./economy";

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

/** Someone who has not said yes yet shows up as a username and nothing else. */
export const getFriends = async (db: Database, userId: string, now: Date) => {
  const [accepted, received, sent] = await Promise.all([
    db
      .select({ id: users.id, username: users.username })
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
  ]);
  const streakFor = await getStreaks(
    db,
    accepted.map(({ id }) => id),
    now,
  );
  return {
    friends: accepted
      .map(({ id, username }) => ({ username, streak: streakFor(id) }))
      .toSorted((one, other) => other.streak - one.streak),
    requests: received.map(({ username }) => username),
    asked: sent.map(({ username }) => username),
  };
};
