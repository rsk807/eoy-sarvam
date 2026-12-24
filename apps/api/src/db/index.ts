import { drizzle } from "drizzle-orm/node-postgres";

import { env } from "../env";
import { users } from "./schema";

export const db = drizzle(env.DATABASE_URL, { schema: { users } });
