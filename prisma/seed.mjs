// Seed script: loads test users (one per role).
// Run with:  npx prisma db seed
// Later modules will add the section 5 benchmark master data here.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// Test logins for the demo. All share one password; see README.
const TEST_PASSWORD = "demo123";

const users = [
  { username: "salesman.a", name: "Salesman A", role: "SALESMAN" },
  { username: "salesman.b", name: "Salesman B", role: "SALESMAN" },
  { username: "admin", name: "Factory Admin", role: "ADMIN" },
  { username: "production", name: "Production Supervisor", role: "PRODUCTION" },
  { username: "accountant", name: "Accountant", role: "ACCOUNTANT" },
  { username: "owner", name: "Owner", role: "OWNER" },
];

async function main() {
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
  for (const u of users) {
    // upsert = create if missing, update if present, so the seed can be rerun.
    await db.user.upsert({
      where: { username: u.username },
      update: { name: u.name, role: u.role, passwordHash, active: true },
      create: { ...u, passwordHash },
    });
  }
  console.log(`Seeded ${users.length} users (password: ${TEST_PASSWORD})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
