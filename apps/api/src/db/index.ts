import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

/** Any Postgres driver: node-postgres in production, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, Record<string, never>>;

export const connect = (url: string): Database => drizzle(url);
