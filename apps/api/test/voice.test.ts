import { afterEach, expect, spyOn, test } from "bun:test";
import { SarvamAIClient } from "sarvamai";

import { BilledError } from "../src/billed-error";
import { describeError } from "../src/describe-error";
import { createTodoAi } from "../src/todo-ai";
import { createVoice } from "../src/voice";

const KEY = "secret-key";
let server: Bun.Server<undefined>;
afterEach(() => server.stop(true));

const connectTo = (running: typeof server) => {
  server = running;
  const base = `http://localhost:${running.port}`;
  return new SarvamAIClient({
    apiSubscriptionKey: KEY,
    environment: { base, creative: base, production: base.replace("http", "ws") },
  });
};

test("sending after Sarvam has closed is harmless", async () => {
  const client = connectTo(
    Bun.serve({
      port: 0,
      fetch: (request, running) =>
        running.upgrade(request) ? undefined : new Response(null, { status: 400 }),
      websocket: {
        open: (socket) => void setTimeout(() => socket.close(1011), 20),
        message: () => undefined,
      },
    }),
  );
  const ended = Promise.withResolvers<Error | undefined>();
  const voice = await createVoice(client, KEY)(16_000, () => undefined, ended.resolve);
  expect(await ended.promise).toBeInstanceOf(Error);
  expect(() => voice.send(new Uint8Array(320))).not.toThrow();
  expect(() => voice.stop()).not.toThrow();
  expect(() => voice.close()).not.toThrow();
});

test("a refused connection never carries the key", async () => {
  const client = connectTo(Bun.serve({ port: 0, fetch: () => new Response("no", { status: 401 }) }));
  const problem: unknown = await createVoice(client, KEY)(
    16_000,
    () => undefined,
    () => undefined,
  ).catch((error: unknown) => error);
  expect(problem).toBeInstanceOf(Error);
  expect(Bun.inspect(problem)).not.toContain(KEY);
});

const request = {
  words: "clean the room",
  language: "en-IN" as const,
  today: "2026-12-25",
  clock: "11:30",
  others: [],
};
const reply = (content: string) =>
  Response.json({
    id: "1",
    object: "chat.completion",
    created: 1,
    model: "m",
    choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }],
  });

test("an unusable answer was still paid for, but no answer was not", async () => {
  const quiet = spyOn(console, "error").mockImplementation(() => undefined);
  const unusable = createTodoAi(
    connectTo(Bun.serve({ port: 0, fetch: () => reply('{"title":"my private words"}') })),
  );
  const answered: unknown = await unusable.writeTodo(request).catch((error: unknown) => error);
  await server.stop(true);
  const down = createTodoAi(
    connectTo(Bun.serve({ port: 0, fetch: () => new Response("my private words", { status: 503 }) })),
  );
  const unanswered: unknown = await down.writeTodo(request).catch((error: unknown) => error);
  const logged = JSON.stringify(quiet.mock.calls);
  quiet.mockRestore();
  expect(answered).toBeInstanceOf(BilledError);
  expect(unanswered).toBeInstanceOf(Error);
  expect(unanswered).not.toBeInstanceOf(BilledError);
  expect(logged).toContain("503");
  expect(logged).not.toContain("private");
});

test("only our own messages are logged", () => {
  server = Bun.serve({ port: 0, fetch: () => new Response() });
  class QueryError extends Error {}
  expect(describeError(new Error("There is no Sarvam key"))).toBe("There is no Sarvam key");
  expect(describeError(new QueryError("insert into todos: my private words"))).toBe("QueryError");
  expect(describeError({ headers: KEY })).toBe("Unknown error");
});
