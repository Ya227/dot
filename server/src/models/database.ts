import { readFileSync } from "node:fs";

import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config();

const sslMode = process.env.DB_SSL_MODE ?? "require";
if (!["disable", "require", "verify-full"].includes(sslMode)) {
  throw new Error("DB_SSL_MODE должен быть disable, require или verify-full");
}
const caFile = process.env.DB_SSL_CA_FILE;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 8000,
  ssl:
    sslMode === "disable"
      ? false
      : {
          rejectUnauthorized: sslMode === "verify-full",
          ...(caFile ? { ca: readFileSync(caFile, "utf8") } : {}),
        },
});

pool.on("error", (error) => console.error("Ошибка соединения PostgreSQL", error.name));

const requiredTables = [
  "users",
  "auth_sessions",
  "dreams",
  "dream_board_items",
  "plan_stages",
  "plan_tasks",
  "plan_ai_proposals",
  "dream_chat_messages",
  "habits",
  "habit_completions",
  "habit_activity_periods",
];

export async function databaseStatus() {
  try {
    const query = {
      text: "SELECT name FROM unnest($1::text[]) AS tables(name) WHERE to_regclass(name) IS NULL",
      values: [requiredTables],
      query_timeout: 5000,
    };
    const result = await pool.query(query);
    return result.rows.length ? "schema_missing" : "ready";
  } catch {
    return "unavailable";
  }
}

export default pool;
