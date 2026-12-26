import type { Server, ServerWebSocket, WebSocketHandler } from "bun";
import { z } from "zod";

import { findSession } from "./auth";
import type { Database } from "./db";
import { describeError } from "./describe-error";
import { withinLimit } from "./reading";
import { bearerToken } from "./tokens";
import type { Listen, Voice } from "./voice";

const LONGEST_MS = 60_000;
/** How long the last words may take after the person stops talking. */
const LAST_WORDS_MS = 5000;
const BYTES_PER_SAMPLE = 2;

/** Sarvam refuses any other sample rate. */
const query = z.object({ rate: z.enum(["8000", "16000"]).transform(Number) });

export type Recording = {
  userId: string;
  rate: number;
  /** Missing until Sarvam is ready. */
  voice?: Voice;
  /** What was said before that. */
  waiting: Array<Uint8Array>;
  bytes: number;
  stopped: boolean;
  left: boolean;
  timer?: Timer;
};
type Phone = ServerWebSocket<Recording>;

const fail = (phone: Phone, error: "daily_limit" | "ai_unavailable") => {
  phone.send(JSON.stringify({ error }));
  phone.close(1011);
};

const stop = (phone: Phone) => {
  const recording = phone.data;
  if (recording.stopped) {
    return;
  }
  recording.stopped = true;
  clearTimeout(recording.timer);
  recording.timer = setTimeout(() => phone.close(1000), LAST_WORDS_MS);
  recording.voice?.stop();
};

/**
 * Passes speech from the phone to Sarvam and the words back, so the Sarvam key stays here.
 * The phone sends 16-bit mono PCM and then "stop". It gets { text } with everything so far, or { error }.
 */
export const createListener = (
  db: Database,
  listen: Listen | undefined,
  clock: () => Date = () => new Date(),
  longestMs = LONGEST_MS,
) => {
  const websocket: WebSocketHandler<Recording> = {
    maxPayloadLength: 64 * 1024,

    open: async (phone) => {
      const recording = phone.data;
      recording.timer = setTimeout(() => stop(phone), longestMs);
      try {
        const voice = await withinLimit(db, recording.userId, "speech", clock(), () => {
          if (!listen) {
            throw new Error("There is no Sarvam key");
          }
          return listen(
            recording.rate,
            (text) => phone.send(JSON.stringify({ text })),
            (problem) => {
              if (problem) {
                console.error(problem.message);
                fail(phone, "ai_unavailable");
              } else {
                phone.close(1000);
              }
            },
          );
        });
        if (voice === "limit") {
          fail(phone, "daily_limit");
          return;
        }
        if (recording.left) {
          voice.close();
          return;
        }
        recording.voice = voice;
        for (const pcm of recording.waiting.splice(0)) {
          voice.send(pcm);
        }
        if (recording.stopped) {
          voice.stop();
        }
      } catch (error) {
        console.error("Could not listen:", describeError(error));
        fail(phone, "ai_unavailable");
      }
    },

    message: (phone, message) => {
      const recording = phone.data;
      if (typeof message === "string") {
        if (message === "stop") {
          stop(phone);
        }
        return;
      }
      if (recording.stopped) {
        return;
      }
      recording.bytes += message.byteLength;
      if (recording.bytes > recording.rate * BYTES_PER_SAMPLE * (LONGEST_MS / 1000)) {
        stop(phone);
      } else if (recording.voice) {
        recording.voice.send(message);
      } else {
        recording.waiting.push(message);
      }
    },

    close: ({ data: recording }) => {
      recording.left = true;
      clearTimeout(recording.timer);
      recording.voice?.close();
    },
  };

  return {
    /** Returns nothing once the phone is connected. */
    connect: async (request: Request, server: Server<Recording>) => {
      const token = bearerToken(request.headers.get("Authorization") ?? undefined);
      const session = token ? await findSession(db, token, clock()) : undefined;
      if (!session) {
        return Response.json({ error: "unauthorized" }, { status: 401 });
      }
      const asked = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      if (!asked.success) {
        return Response.json({ error: "bad_rate" }, { status: 400 });
      }
      const data: Recording = {
        userId: session.user.id,
        rate: asked.data.rate,
        waiting: [],
        bytes: 0,
        stopped: false,
        left: false,
      };
      return server.upgrade(request, { data })
        ? undefined
        : Response.json({ error: "not_a_websocket" }, { status: 426 });
    },
    websocket,
  };
};
