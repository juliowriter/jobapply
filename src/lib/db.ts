import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const pool = mysql.createPool({
  socketPath: process.env.DB_SOCKET || "/var/lib/mysql/mysql.sock",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "jobapply",
  waitForConnections: true,
  connectionLimit: 10,
  // Fail fast instead of piling up requests forever if the DB is unreachable
  queueLimit: 200,
  connectTimeout: 10_000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 30_000,
});

export const db = drizzle(pool, { schema, mode: "default" });
export { pool };
