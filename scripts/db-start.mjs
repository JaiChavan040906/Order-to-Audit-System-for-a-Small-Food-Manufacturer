// Starts a local PostgreSQL 17 server without Docker, using the
// embedded-postgres package (it ships the real Postgres binaries).
// Data is kept in ./.pgdata so it survives restarts.
//
//   npm run db:start      (leave it running, Ctrl+C to stop)
//
// Settings match docker-compose.yml and .env.example, so the same
// DATABASE_URL works for both.
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const DATA_DIR = "./.pgdata";
const DB_NAME = "order_to_audit";

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: "ota",
  password: "ota",
  port: 5432,
  persistent: true,
  autoRehydrateSymlinks: true,
  // UTF-8 so names and the ₹ sign are stored correctly on Windows too.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

async function main() {
  const firstRun = !existsSync(DATA_DIR);
  if (firstRun) {
    console.log("Creating a new database cluster in", DATA_DIR);
    await pg.initialise();
  }

  await pg.start();

  if (firstRun) await pg.createDatabase(DB_NAME);

  console.log(`PostgreSQL is ready on localhost:5432 (database "${DB_NAME}"). Press Ctrl+C to stop.`);
}

async function shutdown() {
  console.log("\nStopping PostgreSQL…");
  await pg.stop();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch(async (err) => {
  console.error(err);
  await pg.stop().catch(() => {});
  process.exit(1);
});
