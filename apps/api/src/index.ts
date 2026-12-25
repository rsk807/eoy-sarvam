import { createApp } from "./app";
import { connect } from "./db";
import { env } from "./env";

const app = createApp(connect(env.DATABASE_URL));
const server = Bun.serve({ port: env.PORT, hostname: "0.0.0.0", fetch: (request) => app.fetch(request) });
console.log(`API listening on ${server.url.href}`);
