import { expect, test } from "bun:test";

import { app } from "../src/app";

test("health check", async () => {
  const response = await app.request("/health");
  expect(response.status).toBe(200);
});
