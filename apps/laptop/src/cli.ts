import { once } from "node:events";
import { chmod, mkdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir, hostname } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { z } from "zod";

import { addHooks, parseSettings, removeHooks } from "./hooks";

const HEARTBEAT_MS = 60_000;
const REQUEST_TIMEOUT_MS = 3000;

const home = process.env["STOP_PROCRASTINATING_HOME"] ?? path.join(homedir(), ".stop-procrastinating");
const configFile = path.join(home, "config.json");
const heartbeatFile = path.join(home, "last-working");
/** npx runs us from a cache that can be emptied, so the hooks use this copy. */
const installedFile = path.join(home, "cli.mjs");
const settingsFile = path.join(
  process.env["CLAUDE_CONFIG_DIR"] ?? path.join(homedir(), ".claude"),
  "settings.json",
);

const configSchema = z.object({ api: z.url(), token: z.string() });

const HELP = `Tells your phone when your AI agent is working.

  pair <code> --api <url>   Pair with the code shown in the app
  unpair                    Remove the hooks and forget the phone

Add --yes to skip the question.`;

const isMissing = (error: unknown) => error instanceof Error && "code" in error && error.code === "ENOENT";

/** Undefined when the file does not exist. Any other problem is an error. */
const ifExists = async <Value>(value: Promise<Value>) => {
  try {
    return await value;
  } catch (error) {
    if (isMissing(error)) {
      return undefined;
    }
    throw error;
  }
};

const readText = async (file: string) => (await ifExists(readFile(file, "utf8"))) ?? "";

const confirm = async (question: string) => {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  // Without this, closing the input would leave the question open for ever.
  const closed = once(terminal, "close").then(() => "");
  const answer = await Promise.race([terminal.question(question), closed]);
  terminal.close();
  return /^y(es)?$/i.test(answer.trim());
};

/** Written beside the target and moved into place, so a crash cannot leave half a file. */
const writeSafely = async (target: string, content: string, mode: number) => {
  await mkdir(path.dirname(target), { recursive: true });
  // Some people link their settings to a dotfiles folder. Follow the link instead of replacing it.
  const file = (await ifExists(realpath(target))) ?? target;
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, content, { mode });
  await chmod(temporary, mode);
  await rename(temporary, file);
};

const updateSettings = async (change: typeof removeHooks) => {
  const before = await readText(settingsFile);
  const after = `${JSON.stringify(change(parseSettings(before)), null, 2)}\n`;
  if (before) {
    await writeSafely(`${settingsFile}.before-stop-procrastinating`, before, 0o600);
  }
  await writeSafely(settingsFile, after, 0o600);
};

const post = (api: string, route: string, body: unknown, token?: string) =>
  fetch(new URL(route, api), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : null) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

const pair = async (code: string, api: string, skipQuestion: boolean) => {
  // Read the settings first: if they cannot be parsed, stop before using up the code.
  parseSettings(await readText(settingsFile));
  console.log(`This adds hooks to ${settingsFile}.`);
  console.log('They send only the word "working" or "idle", never your prompts, code or file names.');
  if (!skipQuestion && !(await confirm("Continue? [y/N] "))) {
    console.log("Nothing was changed.");
    return 1;
  }

  const response = await post(api, "/laptops", {
    code,
    name: hostname()
      .replace(/\.local$/, "")
      .slice(0, 60),
  });
  if (response.status === 404 || response.status === 400) {
    console.error("That code is wrong or has expired. Get a new one in the app.");
    return 1;
  }
  if (!response.ok) {
    console.error(`The server answered with ${response.status}. Try again.`);
    return 1;
  }
  const { token } = z.object({ token: z.string() }).parse(await response.json());
  await writeSafely(configFile, JSON.stringify({ api, token }), 0o600);
  // It belongs to the pairing before this one, and would keep the first report from being sent.
  await rm(heartbeatFile, { force: true });
  await writeSafely(installedFile, await readFile(import.meta.filename, "utf8"), 0o600);
  await updateSettings((settings) => addHooks(settings, process.execPath, installedFile));
  console.log("Paired. Restart any open Claude Code session, then give it a task.");
  console.log(`To undo this, run: node "${installedFile}" unpair`);
  return 0;
};

const unpair = async () => {
  await updateSettings(removeHooks);
  await rm(home, { recursive: true, force: true });
  console.log("Unpaired. The hooks are gone. You can also remove this laptop in the app.");
  return 0;
};

const wasJustReported = async () => {
  try {
    return Date.now() - (await stat(heartbeatFile)).mtimeMs < HEARTBEAT_MS;
  } catch {
    return false;
  }
};

/** Runs inside Claude Code. It never reads the hook's input, never prints, and never fails. */
const hook = async (status: "working" | "idle") => {
  try {
    if (status === "working" && (await wasJustReported())) {
      return 0;
    }
    const { api, token } = configSchema.parse(JSON.parse(await readFile(configFile, "utf8")));
    const response = await post(api, "/agent/status", { status }, token);
    if (status === "working" && response.ok) {
      await writeFile(heartbeatFile, "");
    } else {
      await rm(heartbeatFile, { force: true });
    }
  } catch {
    // Offline or unpaired. The API treats a silent laptop as idle.
  }
  return 0;
};

const main = async (args: Array<string>) => {
  const [command, value] = args;
  if (command === "hook" && (value === "working" || value === "idle")) {
    return hook(value);
  }
  if (command === "unpair") {
    return unpair();
  }
  const api = args[args.indexOf("--api") + 1];
  const code = args
    .slice(1)
    .join(" ")
    .match(/^\s*(\d{3})\s?(\d{3})\b/);
  if (command === "pair" && code && args.includes("--api") && z.url().safeParse(api).success && api) {
    return pair(`${code[1]}${code[2]}`, api, args.includes("--yes"));
  }
  console.log(HELP);
  return 1;
};

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
