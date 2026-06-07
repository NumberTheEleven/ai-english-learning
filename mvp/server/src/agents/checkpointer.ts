/**
 * PostgreSQL Checkpointer for LangGraph
 * Persists graph state to PostgreSQL for breakpoint recovery
 */

import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { Pool } from "pg";

let pool: Pool | null = null;
let checkpointer: PostgresSaver | null = null;

/**
 * Initialize the Postgres checkpointer
 * Call once at server startup
 */
export async function initCheckpointer(): Promise<PostgresSaver> {
  if (checkpointer) return checkpointer;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("[checkpointer] DATABASE_URL not set");
  }

  pool = new Pool({ connectionString, max: 5 });

  checkpointer = new PostgresSaver(pool);
  await checkpointer.setup();

  console.log("[checkpointer] PostgresSaver initialized");
  return checkpointer;
}

/**
 * Get the checkpointer instance (must call initCheckpointer first)
 */
export function getCheckpointer(): PostgresSaver | null {
  return checkpointer;
}

/**
 * Close the checkpointer connection pool
 */
export async function closeCheckpointer(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    checkpointer = null;
    console.log("[checkpointer] Connection pool closed");
  }
}
