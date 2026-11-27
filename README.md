# Order-to-Audit: Snack Factory

A system for a small packaged-snack manufacturer that takes a salesman's order
all the way to the monthly auditor's report: orders, GST invoices, recipe (BOM)
based production, ledger-based stock, costing and reports.

> Work in progress. Built module by module; see "Status" below.

## Stack

- **Next.js 16 (JavaScript)**: one codebase for the mobile salesman screens and the
  desktop admin, production and accounts screens. Server actions keep the
  business logic on the server.
- **PostgreSQL + Prisma 7**: a real relational database; the Prisma schema file
  doubles as the data model documentation.
- **Tailwind CSS** for mobile-friendly screens.

## Run it locally

Requirements: Node.js 20+.

```bash
npm install
cp .env.example .env          # then change SESSION_SECRET
```

Start PostgreSQL, using **either** option:

```bash
npm run db:start              # A) no Docker: embedded PostgreSQL 17, keep this terminal open
docker compose up -d db       # B) Docker
```

Then, in another terminal:

```bash
npx prisma migrate dev        # create the tables
npx prisma db seed            # load test users (and later the benchmark data)
npm run dev                   # open http://localhost:3000
```

## Test logins

All test users share the password `demo123`.

| Username | Role | Lands on |
|---|---|---|
| `salesman.a`, `salesman.b` | Salesman | `/sales` |
| `admin` | Factory admin | `/admin` |
| `production` | Production supervisor | `/production` |
| `accountant` | Accountant / auditor (read-only) | `/accounts` |
| `owner` | Owner | `/owner` (can view every section) |

## Status

- [x] Module 1: project setup, login, five roles with role-based access
- [ ] Module 2: masters (products, customers, materials, units, BOM) and benchmark seed data
- [ ] Module 3: stock ledger
- [ ] Further modules: purchases, production, orders, GST invoices, payments, costing, reports

## Design notes (so far)

- **Roles**: `src/lib/roles.js` is the single place that says which role can
  open which section. `src/proxy.js` does a quick redirect; every section layout
  calls `requireRole()` again on the server, so access is never decided by the
  browser alone.
- **Sessions**: a signed JWT (HS256) in an httpOnly cookie, valid for 12 hours.
  Passwords are stored as bcrypt hashes.
