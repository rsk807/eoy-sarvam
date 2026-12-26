import { createApp } from "./app";
import { connect } from "./db";
import { env } from "./env";
import { createSarvam } from "./sarvam";

const app = createApp(connect(env.DATABASE_URL), {
  passkeyDomain: env.PASSKEY_DOMAIN,
  ai: env.SARVAM_API_KEY ? createSarvam(env.SARVAM_API_KEY) : undefined,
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
    return app.fetch(request);
  },
});
console.log(`API listening on ${server.url.href}`);
