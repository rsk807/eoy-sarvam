import { createApp } from "./app";
import { connect } from "./db";
import { env } from "./env";
import { createSarvam } from "./sarvam";

const app = createApp(connect(env.DATABASE_URL), {
  ai: env.SARVAM_API_KEY ? createSarvam(env.SARVAM_API_KEY) : undefined,
});
const server = Bun.serve({ port: env.PORT, hostname: "0.0.0.0", fetch: (request) => app.fetch(request) });
console.log(`API listening on ${server.url.href}`);
