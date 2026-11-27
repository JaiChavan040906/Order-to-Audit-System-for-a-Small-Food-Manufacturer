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
npm run db:migrate            # create the tables and generate the Prisma client
npx prisma db seed            # load test users and the section 5 benchmark master data
npm run dev                   # open http://localhost:3000
npm test                      # unit tests for quantity, money and GST maths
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
- [x] Module 2: masters (items, units, BOM, customers, suppliers, company) and benchmark seed data
- [ ] Module 3: stock ledger
- [ ] Further modules: purchases, production, orders, GST invoices, payments, costing, reports

## Design notes (so far)

- **No floats for quantities or money.** Quantities are whole numbers in each
  item's base unit (flour in grams, oil in millilitres, pouches in pieces,
  Murukku in packets): 10.5 L is stored as `10500`. Money is whole paisa
  (Rs 7,875.00 is `787500`), percentages are basis points (5% is `500`).
  `src/lib/decimal.js` converts typed text such as `"1.2"` to these integers
  exactly, using BigInt, and refuses input with more decimals than the unit holds.
- **Units.** Global units (KG = 1000 G, L = 1000 ML) are in `src/lib/units.js`;
  item-specific pack units live in the `ItemUnit` table (1 carton of Murukku
  200 g = 20 packets). An item's base unit cannot be changed once created,
  because every stock movement is stored in it.
- **BOM.** A `Bom` belongs to a finished product and gives the expected yield
  per batch (200 packets) plus a variance tolerance (3%). `BomLine` holds the
  standard quantity of each raw or packaging material per batch. Production
  runs will copy these planned quantities when they are recorded, so a later
  BOM edit never changes past variance.
- **Who can edit what.** `EDIT_ROLES` in `src/lib/roles.js`: only the admin edits
  items, customers and suppliers; admin and production supervisor edit BOMs;
  the accountant and owner can view masters but not change them.

- **Roles**: `src/lib/roles.js` is the single place that says which role can
  open which section. `src/proxy.js` does a quick redirect; every section layout
  calls `requireRole()` again on the server, so access is never decided by the
  browser alone.
- **Sessions**: a signed JWT (HS256) in an httpOnly cookie, valid for 12 hours.
  Passwords are stored as bcrypt hashes.

## Assumptions

- All company names, GSTINs, phone numbers and addresses are invented dummy data.
- The brief gives only the finished product's GST (5%). HSN codes and GST rates
  for materials (flour 0%, oil and spices 5%, pouches and cartons 18%) are
  assumptions; they only affect purchase tax, not the benchmark numbers.
- Murukku 200 g uses HSN 2106 90 99 (namkeen), an assumption for this exercise.
- Opening stock is a stock movement, not master data, so it is loaded with the
  stock ledger (module 3).
