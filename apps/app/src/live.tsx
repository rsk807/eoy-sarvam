import { addNetworkStateListener } from "expo-network";
import { useEffect } from "react";
import { AppState } from "react-native";
import { z } from "zod";

import { getSecondsLeft } from "@/blocker";
import { endBreak, holdBreak, openChallenge } from "@/challenge";
import { useMe } from "@/me";
import { useSettings } from "@/settings";
import { openSocket } from "@/socket";

const RETRY_MS = 10_000;

const messageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("left"), id: z.number() }),
  z.object({
    type: z.literal("challenge"),
    id: z.number(),
    challenge: z.object({
      id: z.string(),
      from: z.string(),
      title: z.string(),
      proof: z.string(),
      currency: z.enum(["mind", "health", "strength"]),
      reward: z.number(),
    }),
  }),
  z.object({ type: z.literal("end") }),
]);

const answer = async (data: string) => {
  const message = messageSchema.parse(JSON.parse(data));
  switch (message.type) {
    case "left":
      return { id: message.id, seconds: getSecondsLeft() };
    case "challenge":
      return { id: message.id, ok: await holdBreak(message.challenge) };
    case "end":
      await endBreak();
      return undefined;
  }
};

/** Stays connected while another app is open, because the blocker keeps this app running. */
const stayConnected = () => {
  let socket: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const connect = () => {
    clearTimeout(timer);
    if (socket || stopped) {
      return;
    }
    const next = openSocket("/live");
    let opened = false;
    socket = next;
    next.addEventListener("open", () => {
      opened = true;
      // React Native cannot close a socket that is still connecting.
      if (stopped) {
        next.close();
      }
    });
    next.addEventListener("message", ({ data }) => {
      answer(String(data))
        .then((reply) => reply && next.send(JSON.stringify(reply)))
        .catch((error: unknown) => console.error("Live message failed:", error));
    });
    next.addEventListener("close", () => {
      socket = undefined;
      if (opened) {
        connect();
      } else if (!stopped) {
        // Android holds this timer back while the app is hidden, so the network listener helps out.
        timer = setTimeout(connect, RETRY_MS);
      }
    });
  };

  connect();
  const network = addNetworkStateListener(({ isConnected }) => {
    if (isConnected) {
      connect();
    }
  });
  const app = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      connect();
    }
  });
  return () => {
    stopped = true;
    clearTimeout(timer);
    network.remove();
    app.remove();
    if (socket?.readyState === WebSocket.OPEN) {
      socket.close();
    }
  };
};

const showHeldBreak = () => {
  const { heldBreak } = useSettings.getState();
  if (heldBreak) {
    openChallenge(heldBreak.id);
  }
};

/** Lets friends see breaks and send challenges, for people who turned that on. */
export function Live() {
  const sharing = useMe(0).data?.sharing ?? false;

  useEffect(() => (sharing ? stayConnected() : undefined), [sharing]);

  // They may have put the app away to do the challenge, and come back to prove it.
  useEffect(() => {
    showHeldBreak();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        showHeldBreak();
      }
    });
    return () => subscription.remove();
  }, []);

  return null;
}
