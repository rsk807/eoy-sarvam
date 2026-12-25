import { createMiddleware } from "hono/factory";

const WINDOW_MS = 60_000;

/** Counts requests from each address in memory, so it only holds while the API runs as one instance. */
export const rateLimit = (perMinute: number, clock: () => Date) => {
  const hits = new Map<string, number>();
  let windowEnd = 0;
  return createMiddleware(async (c, next) => {
    const now = clock().getTime();
    if (now >= windowEnd) {
      hits.clear();
      windowEnd = now + WINDOW_MS;
    }
    // Set in index.ts from the connection itself, so a caller cannot choose it.
    const address = c.req.header("X-Real-IP") ?? "unknown";
    const count = (hits.get(address) ?? 0) + 1;
    hits.set(address, count);
    if (count > perMinute) {
      return c.json({ error: "slow_down" } as const, 429);
    }
    return next();
  });
};
