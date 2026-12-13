import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import pg from "pg";

/** ADR 0005: the checkpointer's tables live in their own schema, apart from `app`. */
export const CHECKPOINT_SCHEMA = "checkpoints";

/**
 * The production checkpointer, with its own connection pool. Call `setup()` once before the server listens,
 * and `end()` on shutdown. The URL must not carry Prisma's `schema` parameter, so it is removed here.
 */
export function createPostgresCheckpointer(databaseUrl: string): PostgresSaver {
  const url = new URL(databaseUrl);
  url.searchParams.delete("schema");
  const pool = new pg.Pool({ connectionString: url.toString() });
  // Without a listener, a database that drops an idle connection (a restart, a failover) crashes the server. The pool replaces the connection itself.
  pool.on("error", (error) => console.error("Checkpointer pool: lost an idle database connection", error));
  return new PostgresSaver(pool, undefined, { schema: CHECKPOINT_SCHEMA });
}
