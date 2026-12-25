import type { AppType } from "@playcosi/api";
import { hc } from "hono/client";

import { useSession } from "@/session";

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

const TIMEOUT_MS = 10_000;
type Init = RequestInit & { timeout?: number };

export const api = hc<AppType>(API_URL, {
  headers: (): Record<string, string> => {
    const { token } = useSession.getState();
    return token ? { Authorization: `Bearer ${token}` } : {};
  },
  fetch: async (input: RequestInfo | URL, { timeout = TIMEOUT_MS, ...init }: Init = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  },
});
