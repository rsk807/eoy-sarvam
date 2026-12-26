import { createApp } from "./app";
import { createBookshelf } from "./bookshelf";
import { connect } from "./db";
import { env } from "./env";
import { gutenberg } from "./gutenberg";
import { createListener } from "./listen";
import { createLive } from "./live";
import { createSarvam } from "./sarvam";
import { websocket } from "./socket";

const STOCK_EVERY_MS = 15 * 60_000;
const STOCK_PAUSE_MS = 2000;

const db = connect(env.DATABASE_URL);
const bookshelf = createBookshelf(db, gutenberg);
const ai = env.SARVAM_API_KEY ? createSarvam(env.SARVAM_API_KEY) : undefined;
const listener = createListener(db, ai?.listen);
const live = createLive(db);
const app = createApp(db, {
  passkeyDomain: env.PASSKEY_DOMAIN,
  bookshelf,
  ai,
  live,
});
const page = `${import.meta.dir}/../public`;
const server = Bun.serve({
  port: env.PORT,
  hostname: "0.0.0.0",
  // Bun hangs up after 10 quiet seconds, and Sarvam can need longer to translate a chapter or write a quiz.
  idleTimeout: 180,
  routes: {
    "/": new Response(Bun.file(`${page}/index.html`)),
    "/style.css": new Response(Bun.file(`${page}/style.css`)),
    "/icon.svg": new Response(Bun.file(`${page}/icon.svg`)),
  },
  fetch: (request, connection) => {
    if (!env.BEHIND_PROXY) {
      request.headers.set("X-Real-IP", connection.requestIP(request)?.address ?? "unknown");
    }
    switch (new URL(request.url).pathname) {
      case "/listen":
        return listener.connect(request, connection);
      case "/live":
        return live.connect(request, connection);
      default:
        return app.fetch(request);
    }
  },
  websocket,
});
console.log(`API listening on ${server.url.href}`);

// Runs beside the API, so a slow or missing Project Gutenberg never delays the start.
const keepStocked = async () => {
  try {
    await bookshelf.stock(new Date(), STOCK_PAUSE_MS);
  } catch (error) {
    console.error("The library is not complete yet:", error instanceof Error ? error.message : error);
  }
  setTimeout(() => void keepStocked(), STOCK_EVERY_MS);
};
void keepStocked();
