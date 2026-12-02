// Applies pending Prisma migrations during a Vercel production build, so the
// database schema is always up to date before the new code goes live.
//
// - Skipped outside Vercel production builds (local builds, preview deployments),
//   so previews never touch the production database.
// - Skipped when DATABASE_URL is not set (memory mode).
// - A failed migration fails the build: Vercel then keeps serving the previous
//   deployment instead of new code against an outdated schema.
import { spawnSync } from "node:child_process";

const log = (msg) => console.log(`[migrate] ${msg}`);

if (process.env.VERCEL_ENV !== "production") {
  log("skipped: not a Vercel production build.");
  process.exit(0);
}

if (!process.env.DATABASE_URL) {
  log("skipped: DATABASE_URL is not set, the app runs in memory mode.");
  process.exit(0);
}

if (!process.env.DIRECT_URL) {
  console.error(
    "[migrate] DIRECT_URL is not set. Migrations need a direct (non-pgbouncer) connection: " +
      "on Supabase, use the Session pooler URL on port 5432."
  );
  process.exit(1);
}

log("applying migrations (prisma migrate deploy)...");
const result = spawnSync("prisma", ["migrate", "deploy"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

if (result.status !== 0) {
  console.error(
    "[migrate] Migration failed, so the build stops and the current deployment stays live.\n" +
      "[migrate] Error P3005 (database schema is not empty) means the database was created with `prisma db push`.\n" +
      "[migrate] Mark the initial migration as applied once, then redeploy:\n" +
      "[migrate]   pnpm --filter @fintrack/database exec prisma migrate resolve --applied 0_init\n" +
      "[migrate] Details: DEPLOYMENT_GUIDE.md."
  );
  process.exit(result.status ?? 1);
}

log("database is up to date.");
