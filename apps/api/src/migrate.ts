import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

import { env } from "./env";

// Runs each time the container starts. The production image has no drizzle-kit.
const pool = new Pool({ connectionString: env.DATABASE_URL });
await migrate(drizzle(pool), { migrationsFolder: `${import.meta.dir}/../drizzle` });
await pool.end();
console.log("Database is up to date");
