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
- **Tailwind CSS** and **lucide-react** icons for the screens: a sidebar on desktop, a menu drawer and (for salesmen) bottom tabs on phones.

## Run it

### With Docker (one command)

```bash
docker compose up --build
```

Then open <http://localhost:3000> and sign in with a test login below
(if port 3000 is taken: `APP_PORT=3200 docker compose up --build`). The app
container applies the database migrations and loads the benchmark seed data
on start. Tested: build, migrations, seed, login, a salesman order, approval,
GST invoice and its PDF, all inside the containers. To start the benchmark again from scratch:
`docker compose down -v`, then `docker compose up --build`.

### Without Docker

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
- [x] Module 5: production runs against the BOM (start/issue, complete/output), planned vs actual, variance alerts, WIP, cancellation, production report CSV
- [x] Module 6: salesman mobile orders with price list, live GST total, offline capture and sync, order status, customer-wise sales
- [x] Module 7: order verification (edit, approve, reject), stock check with reservations, back-orders, GST invoice with PDF, share by WhatsApp/email, dispatch
- [x] Module 8: payments with oldest-first allocation and advances, credit notes (invoice cancellation), outstanding with ageing, customer statement
- [x] Module 9: costing: overheads per run and per month, cost per packet and margin, costing report and CSV
- [x] Module 10: sales register (invoice lines, by customer, by product), GST summary in GSTR-3B / GSTR-1 shape, CSV exports, print to PDF

## Benchmark results so far (section 5)

| Check | Expected | This system |
|---|---|---|
| Flour closing balance | 120 kg | 120 kg (value Rs 5,175.00 at Rs 43.125/kg average) |
| Oil closing balance | 19.5 L | 19.5 L |
| Pouches closing balance | 306 | 306 (194 issued: 188 packed + 6 damaged) |
| Finished goods after run | 238 packets | 238 packets |
| Yield variance | 188 vs 200, -6%, flagged | -6%, flagged |
| Oil consumption variance | +5%, flagged | +5%, flagged |
| Salesman A order, Retailer A, 150 packets (step 4) | | SO/2026-27/0001, Rs 7,500 + CGST 187.50 + SGST 187.50 = Rs 7,875.00 |
| Salesman B order, Distributor B, 120 packets (step 6) | IGST | SO/2026-27/0002, Rs 6,000 + IGST 300 = Rs 6,300.00 (taken offline, synced) |
| Retailer A invoice (step 5) | Rs 7,500 + 187.50 + 187.50 = Rs 7,875 | INV/2026-27/0001: Rs 7,500.00 + CGST 187.50 + SGST 187.50 = Rs 7,875.00 |
| Finished goods after Retailer A dispatch | 88 packets | 88 packets |
| Retailer A outstanding after Rs 4,000 (step 7) | Rs 3,875 | RCPT/2026-27/0001 set against INV/2026-27/0001; outstanding Rs 3,875.00 (0-30 days) |
| Cost per packet (step 8) | your figure, method stated | **Rs 31.14** per packet: materials Rs 4,055.00 + labour Rs 1,200 + gas/power Rs 600 = Rs 5,855.00 / 188 good packets. Margin Rs 18.86 (37.72%) at Rs 50. Weighted average cost; overheads booked to the run. With FIFO it would be Rs 30.90 (all 40 kg of flour from the Rs 42 opening stock). |
| Distributor B order | shortage of 32 flagged; IGST if invoiced | "Short by 32 PKT" (88 available), IGST shown; suggests 1 batch |

Also flagged: **pouches +3.19%** (194 used against 188 needed for 188 good
packets; the 6 damaged pouches). This is deliberate: packaging is planned
against the packets actually packed (see below), so damaged pouches show up
as packaging wastage instead of being hidden inside the yield loss. Cartons
show 0% (9 used, 9 full cartons needed for 188 packets).

Material cost of the run is Rs 4,055.00 (flour Rs 1,725 + oil Rs 1,470 +
spice Rs 240 + pouches Rs 485 + cartons Rs 135), i.e. Rs 21.57 per good packet
before labour and fuel.

## Reports (section 4.6)

Every report opens for the current month with a date filter, has
**Download CSV** (opens in Excel) and **Save as PDF** (the browser's print
dialog; menus, filters and buttons are hidden in print).

| Report | Where |
|---|---|
| Sales register, customer-wise and product-wise | Reports -> Sales register |
| GST summary (GSTR-3B 3.1(a) and 4(A)(5); GSTR-1 B2B, B2CL, B2CS, credit notes, HSN) | Reports -> GST summary |
| Purchase register | Purchases |
| Stock summary and stock ledger (raw, packaging, finished) | Stock |
| Production report: planned vs actual, yield, wastage | Production runs -> Production report CSV |
| Cost per packet and margin | Costing |
| Payments and collections; outstanding by customer with ageing | Payments; Outstanding |

GST summary rules: every invoice issued in the period is reported, including
ones later cancelled, and the cancelling credit note is reported separately
so they net to zero. B2B = customer has a GSTIN; B2CL = unregistered,
inter-state, invoice above Rs 1 lakh; B2CS = other unregistered sales, by
place of supply and rate. GSTR-3B 3.1(a) and the HSN summary are net of
credit notes; 4(A)(5) is GST on purchases in the period. The cross-head
set-off order is left to the accountant when filing.

## Design notes (so far)

- **Costing.** Cost of a run = materials issued (weighted average, taken
  straight from the stock ledger) + overheads booked to the run (labour,
  gas/power, packing) + a share of the month's general overheads (rent,
  salaries). Monthly overheads are shared among all runs completed that month
  **in proportion to good packets produced**: simple to explain, and fair
  for one product line where every packet takes about the same work. Shares
  are split so they always add up to the paisa (largest remainder). Cost per
  packet = total / **good** packets, so wastage raises the cost of each good
  packet, which is what the owner needs to see. Finished-goods stock stays
  valued at material cost in the ledger; overheads are reported in costing
  rather than revaluing stock after the event.

- **Payments and outstanding.** A payment (`RCPT/2026-27/0001`) is set
  against the customer's unpaid invoices oldest first (`PaymentAllocation`);
  anything left over is held as an advance and used automatically against
  the next invoice. Outstanding for an invoice = total - allocations; a
  customer's balance = invoices - credit notes - payments. UPI, bank and
  cheque payments need a reference number. A wrong payment is cancelled (not
  deleted) and its allocations are removed. Allocation locks the customer row
  so two payments are never set against the same unpaid amount.
- **Ageing** buckets unpaid amounts by days since the invoice date (0-30,
  31-60, 61-90, over 90) and marks anything past the customer's credit days
  as overdue (`src/lib/receivables.js`). Customer statement shows every
  invoice, credit note and payment with a running balance.
- **Credit notes.** A posted invoice is never edited or deleted. It is
  cancelled by a credit note for the full taxable value and GST
  (`CN/2026-27/0001`), so sales and GST for it net to zero. Payments already
  against it become an advance. If the goods had been dispatched and came
  back, they return to stock at the value they left at (SALE_RETURN); if they
  were never dispatched, the reserved packets are simply released.

- **Sales desk flow.** SUBMITTED -> APPROVED -> INVOICED -> DISPATCHED (or
  REJECTED with a reason the salesman sees). Before approving, the admin can
  change quantities and prices; the audit log keeps the old and new figures.
- **Stock check with reservations.** Available = finished stock on hand minus
  packets promised to orders that are approved or invoiced but not yet
  dispatched (`src/lib/stockCheck.js`, `src/lib/salesDesk.js`). Without this,
  two orders could be approved against the same packets. Approval locks the
  item rows (`SELECT ... FOR UPDATE`) so two admins cannot approve against the
  same stock at once. If stock is short, the screen shows the shortage and how
  many recipe batches would cover it; the admin can wait, reject, or
  **approve what is available and move the rest to a back-order** (a new
  order linked to the original).
- **GST invoice.** Numbered per financial year (`INV/2026-27/0001`). The
  customer's name, GSTIN, address and state are copied onto the invoice, so a
  later customer edit never changes an issued invoice. HSN code, taxable
  value, CGST + SGST (same state) or IGST (other state), and the amount in
  words (Indian system) are printed. The PDF is drawn with pdfkit using Noto
  Sans (two font files, so the Rs sign prints correctly).
- **Sharing.** Each invoice has a random 18-byte share token; `/i/<token>`
  serves that one PDF without signing in. The invoice page builds a WhatsApp
  (`wa.me`) link and an email (`mailto:`) with that link; the admin's own
  WhatsApp or mail app sends it.
- **Dispatch** posts SALE_DISPATCH movements (finished stock goes down at the
  weighted average cost) and moves the order to DISPATCHED. Stock leaves on
  dispatch, not on invoice, matching the brief ("dispatch reduces
  finished-goods stock").

- **Salesman orders on the phone** (`/sales/new`). One screen: tap the
  customer (only the salesman's own customers are listed), type or tap +/-
  the quantity in packets or cartons, tap Send; the total with the right GST
  (CGST+SGST in Tamil Nadu, IGST outside) updates as you type. Prices are
  never sent by the phone: the server always takes them from the price list.
- **Offline capture and sync.** Each order gets a random `clientRef` on the
  phone. If it cannot be sent (no network, server down, session expired) it is
  kept in the phone's `localStorage` and resent automatically when the page
  opens, when the network returns and every 30 seconds
  (`src/lib/orderQueue.js`). `SalesOrder.clientRef` is unique, so an order
  that is sent twice is still saved once. Orders the server refuses (wrong
  data) are not retried forever; they stay on the phone with the reason. A
  service worker (`public/sw.js`, production builds only) caches the order
  screen so it can be opened with no network, and a web app manifest lets the
  salesman add it to the home screen.

- **Production runs** have two steps, like the floor. *Start* issues the raw
  materials (PRODUCTION_ISSUE movements); while in progress their value is
  work in progress (shown on the runs page). *Complete* records the good
  packets (PRODUCTION_OUTPUT), the packaging actually used and how much of it
  was damaged. The BOM's quantities, yield and tolerance are copied onto the
  run when it starts, so editing a BOM later never changes past variance.
  Runs are not edited after posting; a wrong run is cancelled (every movement
  reversed at its original value; refused if the packets were already
  dispatched or are promised to approved orders that are not yet dispatched) and entered again, and each step is in the audit log.
- **Planned quantity rule** (`src/lib/production.js`): raw materials are
  planned from the batches started (40 kg flour per batch), because they go
  into the mix before the yield is known. Packaging is planned from the good
  packets actually produced (1 pouch per packet; 10 cartons x 188/200 = 9.4,
  rounded down to 9 full cartons), because you only pack what you made.
  Variance = (actual - planned) / planned; a line is flagged when it is more
  than the tolerance (3%) either way. Exactly 3% is not flagged.
- **Finished goods value** = the run's material cost (raw + packaging at
  weighted average), so 188 packets enter stock at Rs 4,055.00. Labour and
  fuel are added in the costing report rather than in the stock ledger.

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

## Screen design

- One typeface (Plus Jakarta Sans, self-hosted by `next/font`), a deep green
  brand with an amber accent, and design tokens in `src/app/globals.css`
  (`bg-canvas`, `shadow-card`, `bg-brand-*`, status colours).
- Desktop: a sidebar menu per role and a top bar with the date and an alert
  bell (orders waiting, low stock, variance alerts, runs in progress), each
  alert linking to where it is dealt with. Phones: a top bar with the bell and
  a slide-in menu; salesmen get bottom tabs.
- Charts follow fixed rules: one series per chart (no legend box), bars at
  most 24px with rounded tops, hairline gridlines, a hover tooltip on every
  bar, and a hidden table for screen readers. Status (OK / Reorder soon /
  Reorder now) is always an icon plus a word, never colour alone.
- Every section shows a loading skeleton while its data loads.

## Design note

See [docs/DESIGN.md](docs/DESIGN.md): data model (ER diagram), how stock and
BOM consumption are computed, and the costing and valuation method.

## Known gaps

- The service worker could not be exercised in the development browser used
  for testing (its embedded browser does not allow service workers). The
  offline queue itself was tested by stopping the server mid-order; opening
  the order page with no network at all should be checked in Chrome on a phone.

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
