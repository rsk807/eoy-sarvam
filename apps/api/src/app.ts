import { Hono } from "hono";

// Keep routes chained: the mobile app gets its types from this value.
export const app = new Hono().get("/health", (c) => c.json({ ok: true }));

export type AppType = typeof app;
