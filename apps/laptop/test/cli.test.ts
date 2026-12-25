import { afterEach, beforeEach, expect, test } from "bun:test";
import { lstat, mkdir, mkdtemp, rm, stat, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { addHooks, parseSettings, removeHooks } from "../src/hooks";

const cli = path.join(import.meta.dir, "../src/cli.ts");
let directory: string;
let requests: Array<{ path: string; body: string; auth: string | null }>;
let server: ReturnType<typeof Bun.serve>;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "sp-laptop-"));
  requests = [];
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const { pathname } = new URL(request.url);
      const body = await request.text();
      requests.push({ path: pathname, body, auth: request.headers.get("Authorization") });
      if (pathname === "/laptops") {
        return body.includes("482910")
          ? Response.json({ token: "laptop-token" }, { status: 201 })
          : Response.json({ error: "invalid_code" }, { status: 404 });
      }
      return Response.json({ ok: true });
    },
  });
});

afterEach(async () => {
  await server.stop(true);
  await rm(directory, { recursive: true, force: true });
});

const run = async (args: Array<string>, stdin = "") => {
  const child = Bun.spawn([process.execPath, cli, ...args], {
    // Never the real ~/.claude.
    env: {
      ...process.env,
      CLAUDE_CONFIG_DIR: path.join(directory, "claude"),
      STOP_PROCRASTINATING_HOME: path.join(directory, "home"),
    },
    stdin: new Blob([stdin]),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, error, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { out, error, exitCode };
};
const settingsPath = () => path.join(directory, "claude/settings.json");
const pairNow = () => run(["pair", "482910", "--api", server.url.href, "--yes"]);

test("pairing keeps existing settings and hooks", async () => {
  const mine = {
    model: "opus",
    hooks: { Stop: [{ hooks: [{ type: "command", command: "say done" }] }] },
  };
  await Bun.write(settingsPath(), JSON.stringify(mine));
  expect((await pairNow()).exitCode).toBe(0);

  const paired = parseSettings(await Bun.file(settingsPath()).text());
  expect(paired["model"]).toBe("opus");
  expect(paired.hooks?.["Stop"]).toHaveLength(2);
  expect(Object.keys(paired.hooks ?? {}).toSorted((a, b) => a.localeCompare(b))).toEqual([
    "Interrupt",
    "PostToolUse",
    "SessionEnd",
    "Stop",
    "StopFailure",
    "UserPromptSubmit",
  ]);
  expect((await stat(path.join(directory, "home/config.json"))).mode & 0o777).toBe(0o600);

  await run(["unpair"]);
  expect(await Bun.file(settingsPath()).json()).toEqual(mine);
  expect(await Bun.file(path.join(directory, "home/config.json")).exists()).toBe(false);
});

test("a hook sends only the status, even when Claude passes it a prompt", async () => {
  await pairNow();
  const result = await run(["hook", "working"], JSON.stringify({ prompt: "my secret plan" }));
  expect(result).toEqual({ out: "", error: "", exitCode: 0 });
  expect(requests.at(-1)).toEqual({
    path: "/agent/status",
    body: '{"status":"working"}',
    auth: "Bearer laptop-token",
  });
});

test("working is sent at most once a minute, but idle always goes through", async () => {
  await pairNow();
  for (const status of ["working", "working", "idle", "working"]) {
    await run(["hook", status]);
  }
  expect(requests.slice(1).map((request) => request.body)).toEqual([
    '{"status":"working"}',
    '{"status":"idle"}',
    '{"status":"working"}',
  ]);
});

test("settings linked to another folder stay linked", async () => {
  const real = path.join(directory, "dotfiles.json");
  await Bun.write(real, "{}");
  await mkdir(path.join(directory, "claude"));
  await symlink(real, settingsPath());
  await pairNow();
  expect((await lstat(settingsPath())).isSymbolicLink()).toBe(true);
  expect(await Bun.file(real).text()).toContain("hook working");
});

test("a hook stays silent when the laptop is not paired", async () => {
  expect(await run(["hook", "working"])).toEqual({ out: "", error: "", exitCode: 0 });
});

test("a wrong code or a broken settings file changes nothing", async () => {
  expect((await run(["pair", "111111", "--api", server.url.href, "--yes"])).exitCode).toBe(1);
  expect(await Bun.file(settingsPath()).exists()).toBe(false);

  await Bun.write(settingsPath(), "{ broken");
  requests = [];
  expect((await pairNow()).exitCode).toBe(1);
  expect(requests).toEqual([]);
  expect(await Bun.file(settingsPath()).text()).toBe("{ broken");
});

test("pairing twice does not add the hooks twice", () => {
  const once = addHooks({}, "/bin/bun", "/it's here/cli.ts");
  expect(addHooks(once, "/bin/bun", "/it's here/cli.ts")).toEqual(once);
  expect(removeHooks(once)).toEqual({});
});
