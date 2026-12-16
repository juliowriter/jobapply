import type { Config } from "drizzle-kit";

/**
 * Schema source of truth: src/lib/schema.ts
 * Migrations: ./drizzle (0000_baseline_2026-11-16.sql = schema-only mariadb-dump of production)
 * drizzle-kit connects over TCP with the `jobapply` DB user from .env
 * (load it first: set -a; . ./.env; set +a). The app uses the same user over the unix socket.
 *
 *   npx drizzle-kit generate   # create a migration from schema.ts changes
 *   npx drizzle-kit migrate    # apply pending migrations
 *   npx drizzle-kit check      # sanity-check migration history
 */
export default {
  schema: "./src/lib/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "jobapply",
  },
} satisfies Config;
