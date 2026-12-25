import { z } from "zod";

/** Marks our entries, so unpairing removes them and nothing else. */
const MARKER = "stop-procrastinating-hook";

const settingsSchema = z.looseObject({
  hooks: z
    .record(z.string(), z.array(z.looseObject({ hooks: z.array(z.looseObject({})).optional() })))
    .optional(),
});
export type Settings = z.infer<typeof settingsSchema>;

export const parseSettings = (text: string): Settings =>
  settingsSchema.parse(text.trim() ? JSON.parse(text) : {});

const WORKING_EVENTS = ["UserPromptSubmit", "PostToolUse"];
const IDLE_EVENTS = ["Stop", "StopFailure", "Interrupt", "SessionEnd"];

const quote = (value: string) => `'${value.replaceAll("'", String.raw`'\''`)}'`;

const isOurs = (hook: { command?: unknown }) =>
  typeof hook.command === "string" && hook.command.includes(MARKER);

export const removeHooks = (settings: Settings): Settings => {
  const { hooks, ...rest } = settings;
  if (!hooks) {
    return settings;
  }
  const kept = Object.entries(hooks).flatMap(([event, groups]) => {
    const others = groups.flatMap((group) => {
      if (!group.hooks?.some(isOurs)) {
        return [group];
      }
      const remaining = group.hooks.filter((hook) => !isOurs(hook));
      return remaining.length > 0 ? [{ ...group, hooks: remaining }] : [];
    });
    return others.length > 0 || groups.length === 0 ? [[event, others] as const] : [];
  });
  return kept.length > 0 ? { ...rest, hooks: Object.fromEntries(kept) } : rest;
};

export const addHooks = (settings: Settings, node: string, cli: string): Settings => {
  const clean = removeHooks(settings);
  const hooks = { ...clean.hooks };
  const add = (event: string, status: "working" | "idle") => {
    const command = `${quote(node)} ${quote(cli)} hook ${status} # ${MARKER}`;
    // Working reports run in the background so Claude never waits for them. Idle ones finish first,
    // because Claude Code may be about to exit.
    const hook = { type: "command", command, timeout: 5, ...(status === "working" ? { async: true } : null) };
    hooks[event] = [...(hooks[event] ?? []), { hooks: [hook] }];
  };
  for (const event of WORKING_EVENTS) {
    add(event, "working");
  }
  for (const event of IDLE_EVENTS) {
    add(event, "idle");
  }
  return { ...clean, hooks };
};
