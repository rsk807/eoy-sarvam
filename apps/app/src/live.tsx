import { useQueryClient } from "@tanstack/react-query";
import { addNetworkStateListener } from "expo-network";
import { useEffect } from "react";
import { getI18n } from "react-i18next";
import { AppState } from "react-native";
import { z } from "zod";

import { shouldAlert } from "@/agent-alert";
import { getSecondsLeft } from "@/blocker";
import { endBreak, holdBreak, openChallenge } from "@/challenge";
import { useMe } from "@/me";
import { alertAgentFinished, clearAgentAlert } from "@/notifications";
import { challengeSchema, useSettings } from "@/settings";
import { openSocket } from "@/socket";

const RETRY_MS = 10_000;

const messageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("left"), id: z.number() }),
  z.object({
    type: z.literal("challenge"),
    id: z.number(),
    challenge: challengeSchema,
  }),
  z.object({ type: z.literal("end") }),
  z.object({
    type: z.literal("agentFinished"),
    run: z.object({ id: z.string(), seconds: z.number(), endedAt: z.string() }),
  }),
  z.object({ type: z.literal("agentStarted") }),
]);

const tellFinished = async ({ seconds, endedAt }: { seconds: number; endedAt: string }) => {
  const { agentAlert, quietHours } = useSettings.getState();
  const appOpen = AppState.currentState === "active";
  const known = { now: Date.now(), endedAt: Date.parse(endedAt), on: agentAlert, appOpen, quiet: quietHours };
  if (shouldAlert(known)) {
    await alertAgentFinished(seconds, getI18n().t);
  }
};

const answer = async (data: string, refresh: () => void) => {
  const message = messageSchema.parse(JSON.parse(data));
  switch (message.type) {
    case "left":
      return { id: message.id, seconds: getSecondsLeft() };
    case "challenge":
      return { id: message.id, ok: await holdBreak(message.challenge) };
    case "end":
      await endBreak();
      return undefined;
    case "agentFinished":
      refresh();
      await tellFinished(message.run);
      return undefined;
    case "agentStarted":
      refresh();
      await clearAgentAlert();
      return undefined;
  }
};

/**
 * Stays connected while another app is open, because the blocker keeps this app running. `refresh` runs when the
 * price has changed.
 */
const stayConnected = (refresh: () => void) => {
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
      answer(String(data), refresh)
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

const clearSeenAlert = () => {
  clearAgentAlert().catch((error: unknown) => console.error("The alert is still there:", error));
};

/**
 * Hears from friends, for people who share their breaks, and from a paired laptop. The server checks sharing itself
 * before it tells a friend anything.
 */
export function Live() {
  const me = useMe(0).data;
  const agentAlert = useSettings((settings) => settings.agentAlert);
  const client = useQueryClient();
  const needed = me !== undefined && (me.sharing || (agentAlert && me.laptops.length > 0));

  useEffect(
    () => (needed ? stayConnected(() => void client.invalidateQueries({ queryKey: ["me"] })) : undefined),
    [needed, client],
  );

  // Home says the same, with the price of this moment.
  useEffect(() => {
    clearSeenAlert();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        clearSeenAlert();
      }
    });
    return () => subscription.remove();
  }, []);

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
