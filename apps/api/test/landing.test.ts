import { expect, test } from "bun:test";

import { landingRoutes } from "../src/landing";

test("every file the landing page asks for is served", async () => {
  const routes = landingRoutes();
  const textOf = async (path: string) => (await routes[path]?.clone().text()) ?? "";
  const page = await textOf("/");
  const asked = [
    ...page.matchAll(/(?:href|src)="([\w/-]+\.\w+)"/g),
    ...(await textOf("/style.css")).matchAll(/url\("([^"]+)"\)/g),
  ].map(([, path]) => `/${path}`);
  expect(asked).toContain("/landing.js");
  expect(asked.filter((path) => !routes[path])).toEqual([]);
});
