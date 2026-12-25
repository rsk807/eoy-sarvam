import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { and, eq, gt, lte } from "drizzle-orm";
import { z } from "zod";

import { APP_ORIGINS } from "./android-apps";
import type { Database } from "./db";
import { challenges, passkeys, sessions, users } from "./db/schema";
import { createToken, hashToken } from "./tokens";

const APP_NAME = "Stop Procrastinating";
const CHALLENGE_MS = 5 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
export const SESSION_MS = 90 * DAY_MS;

const credential = { id: z.string().min(1), rawId: z.string().min(1), type: z.literal("public-key") };
export const signUpResponse = z.object({
  ...credential,
  response: z.object({ clientDataJSON: z.string(), attestationObject: z.string() }),
});
export const signInResponse = z.object({
  ...credential,
  response: z.object({
    clientDataJSON: z.string(),
    authenticatorData: z.string(),
    signature: z.string(),
  }),
});

const reportRefusal = (error: unknown) => {
  console.warn("Passkey refused:", error instanceof Error ? error.message : error);
  return undefined;
};

const createSession = async (db: Database, userId: string, now: Date) => {
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lte(sessions.expiresAt, now)));
  const token = createToken();
  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    lastUsedAt: now,
    expiresAt: new Date(now.getTime() + SESSION_MS),
  });
  return token;
};

export const findSession = async (db: Database, token: string, now: Date) => {
  const [session] = await db
    .select({
      id: sessions.id,
      lastUsedAt: sessions.lastUsedAt,
      user: { id: users.id, username: users.username },
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)));
  // Using the app keeps it signed in. Once a day is enough, and saves a write on every request.
  if (session && now.getTime() - session.lastUsedAt.getTime() > DAY_MS) {
    await db
      .update(sessions)
      .set({ lastUsedAt: now, expiresAt: new Date(now.getTime() + SESSION_MS) })
      .where(eq(sessions.id, session.id));
  }
  return session;
};

export const endSession = async (db: Database, sessionId: string) => {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
};

const saveChallenge = async (
  db: Database,
  challenge: string,
  newUser: { userId: string; username: string } | undefined,
  now: Date,
) => {
  await db.delete(challenges).where(lte(challenges.expiresAt, now));
  const [saved] = await db
    .insert(challenges)
    .values({ challenge, ...newUser, expiresAt: new Date(now.getTime() + CHALLENGE_MS) })
    .returning({ id: challenges.id });
  if (!saved) {
    throw new Error("The challenge was not saved");
  }
  return saved.id;
};

/** Deleting the challenge is what uses it up, so each one works once, even if the check then fails. */
const takeChallenge = async (db: Database, id: string, now: Date) => {
  const [taken] = await db
    .delete(challenges)
    .where(and(eq(challenges.id, id), gt(challenges.expiresAt, now)))
    .returning();
  return taken;
};

export const createAuth = (db: Database, rpId: string) => ({
  /** Undefined when the username is taken. */
  startSignUp: async (username: string, now: Date) => {
    const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
    if (taken) {
      return undefined;
    }
    const userId = crypto.randomUUID();
    const options = await generateRegistrationOptions({
      rpName: APP_NAME,
      rpID: rpId,
      userName: username,
      userDisplayName: username,
      userID: new TextEncoder().encode(userId),
      attestationType: "none",
      // A passkey that the phone can find by itself, so signing in needs no username.
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    return { challengeId: await saveChallenge(db, options.challenge, { userId, username }, now), options };
  },

  finishSignUp: async (challengeId: string, response: z.infer<typeof signUpResponse>, now: Date) => {
    const expected = await takeChallenge(db, challengeId, now);
    if (!expected?.userId || !expected.username) {
      return { ok: false, error: "refused" } as const;
    }
    const { userId, username, challenge } = expected;
    const result = await verifyRegistrationResponse({
      response: { ...response, clientExtensionResults: {} },
      expectedChallenge: challenge,
      expectedOrigin: APP_ORIGINS,
      expectedRPID: rpId,
    }).catch(reportRefusal);
    if (!result?.verified) {
      return { ok: false, error: "refused" } as const;
    }
    const { credential: passkey } = result.registrationInfo;

    const token = await db.transaction(async (tx) => {
      // Someone may have taken the name since the first step. An existing account never gets a new passkey here.
      const [user] = await tx
        .insert(users)
        .values({ id: userId, username })
        .onConflictDoNothing({ target: users.username })
        .returning({ id: users.id });
      if (!user) {
        return undefined;
      }
      await tx.insert(passkeys).values({
        id: passkey.id,
        userId,
        publicKey: Buffer.from(passkey.publicKey),
        counter: passkey.counter,
      });
      return createSession(tx, userId, now);
    });
    return token ? ({ ok: true, token } as const) : ({ ok: false, error: "username_taken" } as const);
  },

  startSignIn: async (now: Date) => {
    const options = await generateAuthenticationOptions({ rpID: rpId, userVerification: "required" });
    return { challengeId: await saveChallenge(db, options.challenge, undefined, now), options };
  },

  /** Returns a session token, or undefined when the passkey is refused. */
  finishSignIn: async (challengeId: string, response: z.infer<typeof signInResponse>, now: Date) => {
    const expected = await takeChallenge(db, challengeId, now);
    // A challenge made for a sign-up cannot be used to sign in.
    if (!expected || expected.userId) {
      return undefined;
    }
    return db.transaction(async (tx) => {
      const [passkey] = await tx.select().from(passkeys).where(eq(passkeys.id, response.id)).for("update");
      if (!passkey) {
        return undefined;
      }
      const result = await verifyAuthenticationResponse({
        response: { ...response, clientExtensionResults: {} },
        expectedChallenge: expected.challenge,
        expectedOrigin: APP_ORIGINS,
        expectedRPID: rpId,
        credential: {
          id: passkey.id,
          publicKey: new Uint8Array(passkey.publicKey),
          counter: passkey.counter,
        },
      }).catch(reportRefusal);
      if (!result?.verified) {
        return undefined;
      }
      await tx
        .update(passkeys)
        .set({ counter: result.authenticationInfo.newCounter, lastUsedAt: now })
        .where(eq(passkeys.id, passkey.id));
      return createSession(tx, passkey.userId, now);
    });
  },
});
