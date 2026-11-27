# Design note: Order-to-Audit for a snack factory

One system for orders, production, stock, GST billing, collections, costing
and month-end reports. Every transaction is entered once, where it happens,
and everything else is calculated from it.

## 1. Data model

```mermaid
erDiagram
  USER ||--o{ SALES_ORDER : "takes (salesman)"
  CUSTOMER ||--o{ SALES_ORDER : places
  SALES_ORDER ||--|{ SALES_ORDER_LINE : has
  SALES_ORDER ||--o| SALES_ORDER : "back-order of"
  SALES_ORDER ||--o| INVOICE : "billed by"
  INVOICE ||--|{ INVOICE_LINE : has
  INVOICE ||--o| CREDIT_NOTE : "cancelled by"
  CUSTOMER ||--o{ PAYMENT : pays
  PAYMENT ||--o{ PAYMENT_ALLOCATION : "split over"
  INVOICE ||--o{ PAYMENT_ALLOCATION : "paid by"
  SUPPLIER ||--o{ PURCHASE : bills
  PURCHASE ||--|{ PURCHASE_LINE : has
  ITEM ||--o{ BOM : "output of"
  BOM ||--|{ BOM_LINE : "standard per batch"
  ITEM ||--o{ BOM_LINE : material
  BOM ||--o{ PRODUCTION_RUN : "recipe for"
  PRODUCTION_RUN ||--|{ PRODUCTION_RUN_LINE : "planned vs actual"
  PRODUCTION_RUN ||--o{ RUN_OVERHEAD : "labour, gas"
  ITEM ||--o{ ITEM_UNIT : "pack units (CTN)"
  ITEM ||--o{ STOCK_MOVEMENT : "every change"
  STOCK_ADJUSTMENT ||--|| STOCK_MOVEMENT : posts

  ITEM {
    string code "FLOUR, MUR200"
    string type "RAW | PACKAGING | FINISHED"
    string baseUnit "G | ML | PCS | PKT"
    int sellingPricePaisa
  }
  STOCK_MOVEMENT {
    int qty "+ in, - out, base units"
    int valuePaisa "+/- at weighted avg"
    string sourceType "PURCHASE, PRODUCTION_ISSUE, ..."
    int sourceId
    string sourceRef "PUR/2026-27/0001"
  }
  PRODUCTION_RUN {
    int batchesMilli
    int expectedOutput
    int actualOutput
    int materialCostPaisa
    string status
  }
  PRODUCTION_RUN_LINE {
    int qtyPerBatch "copied from BOM"
    int actualQty
    int wastageQty
    int valuePaisa
  }
  INVOICE {
    string number "INV/2026-27/0001"
    string customerGstin "copied"
    bool interState
    int totalPaisa
    string status "POSTED | CANCELLED"
  }
```

Also: `Company` (GSTIN, state), `Unit`, `DocumentSequence` (numbering per
financial year), `MonthlyOverhead`, and `AuditLog` (user, time, action,
before/after for every document change).

**Storage rules.** Quantities are whole numbers in each item's base unit
(40 kg flour = `40000` g; 10.5 L oil = `10500` ml). Money is whole paisa
(Rs 7,875.00 = `787500`). Percentages are basis points (5% = `500`). Text
typed by users is converted with BigInt (`src/lib/decimal.js`), so there is
no floating point anywhere and figures cannot drift.

## 2. How stock is computed

There is **no stock column**. Each change is one `StockMovement` row that
points back to its source document (`sourceType`, `sourceId`, `sourceRef`):

| Document | Movement |
|---|---|
| Opening balance | `OPENING` + |
| Purchase (supplier bill) | `PURCHASE` + at taxable value (GST is input credit, not cost) |
| Production run started | `PRODUCTION_ISSUE` - raw materials |
| Production run completed | `PRODUCTION_ISSUE` - packaging used (incl. damaged); `PRODUCTION_OUTPUT` + good packets |
| Invoice dispatched | `SALE_DISPATCH` - finished packets |
| Credit note, goods back | `SALE_RETURN` + at the value they left at |
| Stock adjustment | `ADJUSTMENT` +/- with a reason |

A balance is `SUM(qty)`; its value is `SUM(valuePaisa)`. The stock summary
shows **opening + receipts - issues +/- adjustments = closing** for any dates.
`postMovement()` (`src/lib/stock.js`) is the only code that writes movements:
it locks the item row (`SELECT ... FOR UPDATE`) and refuses to take out more
than is in stock. Cancelling a document never deletes it; it posts exact
reversing movements and is logged.

**Promised stock.** Before an order is approved, available finished stock =
on hand - packets promised to orders that are approved or invoiced but not
yet dispatched. A shortage is shown with the recipe batches that would cover
it; the admin can approve what is available and back-order the rest.

## 3. How BOM consumption and variance are computed

A `Bom` gives the standard quantity of each material per batch and the
expected yield (Murukku 200 g: 40 kg flour, 10 L oil, 1.2 kg spice,
200 pouches, 10 cartons -> 200 packets). When a run starts, these figures
are **copied onto the run**, so a later BOM edit never changes past runs.

* **Raw materials are planned from the batches started** (40 kg x 1 batch),
  because they go into the mix before the yield is known.
* **Packaging is planned from the good packets produced**: 1 pouch per packet,
  and 10 cartons x 188/200 = 9.4, rounded down to 9 full cartons.
* **Variance** = (actual - planned) / planned; a line or the yield is flagged
  when it is **more than** the BOM's tolerance (3%) either way.

Benchmark run: flour 40/40 kg (0%), oil 10.5/10 L (**+5%, flagged**), spice
0%, pouches 194/188 (**+3.19%, flagged**: the 6 damaged), cartons 9/9 (0%),
yield 188/200 (**-6%, flagged**). Closing: flour 120 kg, oil 19.5 L,
pouches 306, finished goods 238 (88 after Retailer A's dispatch).

## 4. Costing and valuation

**Valuation method: weighted average cost.** A receipt adds its actual cost;
an issue is valued at the current average (balance value / balance qty);
issuing the whole balance takes the whole remaining value, so rounding never
leaves stray paisa. We chose it because it is the usual method for small
Indian manufacturers (and Tally's default), it smooths price changes, and it
needs no lot tracking. Flour: (100 kg x Rs 42 + 60 kg x Rs 45) / 160 kg =
Rs 43.125/kg, so 40 kg = **Rs 1,725.00**. (FIFO would take all 40 kg at Rs 42
= Rs 1,680.)

**Cost of a run** = materials issued (from the ledger) + overheads booked to
the run (labour, gas/power) + a share of the month's general overheads
(rent, salaries). **Overhead rule:** monthly overheads are shared among the
month's completed runs in proportion to **good packets produced** (simple,
and fair for one product line); shares always add up to the paisa.
**Cost per packet = total / good packets**, so wastage raises the cost of each
good packet.

| Benchmark | Rs |
|---|---|
| Materials: flour 1,725 + oil 1,470 + spice 240 + pouches 485 + cartons 135 | 4,055.00 |
| Labour 1,200 + gas/power 600 | 1,800.00 |
| Total for 188 good packets | 5,855.00 |
| **Cost per packet** | **31.14** |
| Margin at Rs 50 | 18.86 (37.72%) |

Finished-goods stock stays valued at material cost in the ledger; overheads
are reported in costing rather than revaluing stock after the event.

**GST.** Same state as the factory (Tamil Nadu) -> CGST + SGST at half the
rate each; other states -> IGST. Each tax is rounded to the paisa. Invoices
are numbered per financial year, copy the customer's details, and are
cancelled only by a full credit note.
