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
npx prisma db seed            # load test users, benchmark master data and opening stock
npm run dev                   # open http://localhost:3000
npm test                      # unit tests for quantity, money, GST and stock maths
```

To rerun the benchmark from a clean database (this deletes all data in the
local development database):

```bash
npm run db:reset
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
- [x] Module 3: stock ledger, opening stock, stock summary, item ledger, adjustments, CSV export, audit log
- [x] Module 4: purchases with supplier bills, GST, financial-year numbering, cancellation, purchase register CSV
- [ ] Further modules: production, orders, GST invoices, payments, costing, reports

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
- **Stock is a ledger, never an overwritten number.** Every change is a row
  in `StockMovement` (+ in, − out) with its source: `sourceType`
  (OPENING, PURCHASE, PRODUCTION_ISSUE, PRODUCTION_OUTPUT, SALE_DISPATCH,
  SALE_RETURN, ADJUSTMENT), `sourceId` and a readable `sourceRef`. A balance is
  `SUM(qty)`; the stock summary shows opening + receipts − issues ± adjustments
  = closing for any date range. `src/lib/stock.js` (`postMovement`) is the only
  code that writes movements. It locks the item row (`SELECT ... FOR UPDATE`)
  so two users cannot post against the same old balance, and refuses to take
  out more than is in stock.
- **Valuation: weighted average cost.** Receipts add their actual cost; issues
  are valued at the current average (balance value / balance quantity), and the
  value is stored on the movement, so closing value is also a plain sum.
  Issuing the whole balance takes the whole remaining value, so rounding never
  leaves stray paisa. We chose weighted average because it is the usual method
  for small Indian manufacturers (and Tally's default), it smooths price
  changes such as flour going from Rs 42 to Rs 45, and it needs no lot
  tracking. Benchmark flour: (100 kg x Rs 42 + 60 kg x Rs 45) / 160 kg =
  Rs 43.125/kg, so 40 kg issued = Rs 1,725.00. Movements are valued in the
  order they are posted.
- **Purchases** (`Purchase`, `PurchaseLine`) record material received against
  a supplier's bill. Posting one creates the document, one PURCHASE ledger
  movement per line and an audit row in a single transaction. Stock is valued
  at the taxable value: GST paid on purchases is recovered as input tax
  credit, so it is not part of material cost. The same supplier bill number
  cannot be entered twice. A purchase is never deleted: cancelling marks it
  CANCELLED and takes the stock back out with exact reversal movements (at the
  original value), and is refused if the material has already been used.
- **Document numbers per financial year.** `DocumentSequence` holds one
  counter per document type and April-March year (`PUR/2026-27/0001`). It is
  incremented inside the transaction that creates the document, so a failed
  save does not use up a number and numbers never repeat.
- **GST split.** `splitGst` in `src/lib/gst.js`: same state as the factory ->
  CGST + SGST at half the rate each; other state -> IGST at the full rate.
  Each tax is rounded to the paisa on its own. The same pure functions
  (`src/lib/billing.js`) compute live totals in the browser and the saved
  totals on the server.
- **Adjustments** (`StockAdjustment`, ADJ-0001...) are the only manual change to
  stock. Each needs a reason, writes one ledger movement and one audit row, and
  can never be edited or deleted; a mistake is undone by an opposite adjustment.
- **Audit trail.** `AuditLog` records user, time, action and details. It is
  written inside the same database transaction as the change it describes.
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
- Opening stock is loaded as OPENING movements dated the 1st of the current
  month. The brief gives no cost for the 50 opening packets of Murukku 200 g;
  we value them at Rs 30.00 per packet. This affects only finished-goods stock
  value, not any benchmark check.
