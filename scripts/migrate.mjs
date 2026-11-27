// npm run db:migrate -- --name add_something
// Runs `prisma migrate dev` with your arguments, then `prisma generate`
// (Prisma 7 no longer regenerates the client during migrate).
import { spawnSync } from "node:child_process";

function run(args) {
  const result = spawnSync("npx", ["prisma", ...args], { stdio: "inherit", shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["migrate", "dev", ...process.argv.slice(2)]);
run(["generate"]);
