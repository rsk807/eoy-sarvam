import { app } from "./app";
import { env } from "./env";

const server = Bun.serve({ port: env.PORT, hostname: "0.0.0.0", fetch: (request) => app.fetch(request) });
console.log(`API listening on ${server.url.href}`);
