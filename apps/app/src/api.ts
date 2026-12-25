import type { AppType } from "@playcosi/api";
import { hc } from "hono/client";

import { useSession } from "@/session";

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

const TIMEOUT_MS = 10_000;

export const api = hc<AppType>(API_URL, {
  headers: (): Record<string, string> => {
    const { token } = useSession.getState();
    return token ? { Authorization: `Bearer ${token}` } : {};
  },
  fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  },
});
