// Seed script: loads test users and the section 5 benchmark master data.
// Run with:  npx prisma db seed
//
// Every record is upserted by its unique code, so the seed can be rerun
// safely. All companies, GSTINs and people here are invented dummy data.
//
// Opening stock (flour 100 kg @ Rs 42 and so on) is loaded as OPENING
// movements in the stock ledger, dated the 1st of the current month.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { UNITS } from "../src/lib/units.js";
import { currentMonth, istDayStart } from "../src/lib/dates.js";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

// Test logins for the demo. All share one password; see README.
const TEST_PASSWORD = "demo123";

const USERS = [
  { username: "salesman.a", name: "Salesman A", role: "SALESMAN" },
  { username: "salesman.b", name: "Salesman B", role: "SALESMAN" },
  { username: "admin", name: "Factory Admin", role: "ADMIN" },
  { username: "production", name: "Production Supervisor", role: "PRODUCTION" },
  { username: "accountant", name: "Accountant", role: "ACCOUNTANT" },
  { username: "owner", name: "Owner", role: "OWNER" },
];

const COMPANY = {
  name: "Sample Snacks Private Limited",
  gstin: "33AABCS1234K1Z5",
  stateCode: "33", // Tamil Nadu: the factory's state decides CGST+SGST vs IGST
  address: "Plot 12, Industrial Estate, Tiruchirappalli, Tamil Nadu 620015",
  phone: "0431-0000000",
  email: "accounts@samplesnacks.example",
};

// Quantities in base units (g, ml, pcs, pkt). Money in paisa. GST in basis points.
// HSN codes and GST rates for materials are assumptions for this exercise;
// the brief fixes only the finished product's GST at 5%.
const ITEMS = [
  { code: "FLOUR", name: "Flour", type: "RAW", baseUnitCode: "G", displayUnitCode: "KG", hsnCode: "1102", gstRateBp: 0, reorderLevel: 50000 },
  { code: "OIL", name: "Cooking oil", type: "RAW", baseUnitCode: "ML", displayUnitCode: "L", hsnCode: "1512", gstRateBp: 500, reorderLevel: 15000 },
  { code: "SPICE", name: "Salt and spice mix", type: "RAW", baseUnitCode: "G", displayUnitCode: "KG", hsnCode: "0910", gstRateBp: 500, reorderLevel: 2000 },
  { code: "POUCH200", name: "200 g pouch", type: "PACKAGING", baseUnitCode: "PCS", displayUnitCode: "PCS", hsnCode: "3923", gstRateBp: 1800, reorderLevel: 300 },
  { code: "CARTON20", name: "Carton (holds 20 packets)", type: "PACKAGING", baseUnitCode: "PCS", displayUnitCode: "PCS", hsnCode: "4819", gstRateBp: 1800, reorderLevel: 20 },
  {
    code: "MUR200", name: "Murukku 200 g", type: "FINISHED", baseUnitCode: "PKT", displayUnitCode: "PKT",
    hsnCode: "21069099", gstRateBp: 500, sellingPricePaisa: 5000, packWeightGrams: 200, reorderLevel: 100,
    extraUnits: [{ unitCode: "CTN", factor: 20 }], // 1 carton = 20 packets
  },
];

// One batch of Murukku 200 g, expected to give 200 packets (section 5).
const BOMS = [
  {
    outputCode: "MUR200",
    name: "Murukku 200 g - standard batch",
    batchOutputQty: 200,
    toleranceBp: 300, // flag variance beyond 3%
    lines: [
      { materialCode: "FLOUR", qtyPerBatch: 40000 }, // 40 kg
      { materialCode: "OIL", qtyPerBatch: 10000 }, // 10 L
      { materialCode: "SPICE", qtyPerBatch: 1200 }, // 1.2 kg
      { materialCode: "POUCH200", qtyPerBatch: 200 }, // 200 pieces
      { materialCode: "CARTON20", qtyPerBatch: 10 }, // 10 pieces
    ],
  },
];

const CUSTOMERS = [
  { code: "RET-A", name: "Retailer A", type: "RETAILER", gstin: "33AAACR1234A1Z5", stateCode: "33", address: "Main Bazaar, Tiruchirappalli, Tamil Nadu", phone: "9000000001", creditDays: 15, salesman: "salesman.a" },
  { code: "DIST-B", name: "Distributor B", type: "DISTRIBUTOR", gstin: "29AAACD5678B1Z3", stateCode: "29", address: "Industrial Area, Bengaluru, Karnataka", phone: "9000000002", creditDays: 30, salesman: "salesman.b" },
];

const SUPPLIERS = [
  { code: "SUP-FLOUR", name: "Supplier A (flour mill)", gstin: "33AAACF1111C1Z1", stateCode: "33", address: "Thanjavur, Tamil Nadu", phone: "9000000011" },
  { code: "SUP-PACK", name: "Supplier B (packaging)", gstin: "33AAACP2222D1Z2", stateCode: "33", address: "Coimbatore, Tamil Nadu", phone: "9000000012" },
];

// Opening stock from section 5. qty in base units, rate in paisa per base unit
// group: value = qty x rate exactly (flour: 100 kg x Rs 42 = Rs 4,200).
// The brief gives no cost for the 50 opening packets of Murukku; we assume
// Rs 30.00 per packet (last month's cost). It does not affect the benchmark
// checks, only the stock value of finished goods.
const OPENING_STOCK = [
  { code: "FLOUR", qty: 100000, valuePaisa: 100 * 4200 }, // 100 kg @ Rs 42/kg
  { code: "OIL", qty: 30000, valuePaisa: 30 * 14000 }, // 30 L @ Rs 140/L
  { code: "SPICE", qty: 5000, valuePaisa: 5 * 20000 }, // 5 kg @ Rs 200/kg
  { code: "POUCH200", qty: 500, valuePaisa: 500 * 250 }, // 500 @ Rs 2.50
  { code: "CARTON20", qty: 30, valuePaisa: 30 * 1500 }, // 30 @ Rs 15
  { code: "MUR200", qty: 50, valuePaisa: 50 * 3000 }, // 50 packets @ Rs 30 (assumed)
];

// ---------------------------------------------------------------------------
// Loaders
// ---------------------------------------------------------------------------

async function seedUsers() {
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
  for (const u of USERS) {
    await db.user.upsert({
      where: { username: u.username },
      update: { name: u.name, role: u.role, passwordHash, active: true },
      create: { ...u, passwordHash },
    });
  }
}

async function seedCompanyAndUnits() {
  await db.company.upsert({ where: { id: 1 }, update: COMPANY, create: { id: 1, ...COMPANY } });
  for (const u of UNITS) {
    await db.unit.upsert({ where: { code: u.code }, update: u, create: u });
  }
}

async function seedItems() {
  for (const { extraUnits = [], ...item } of ITEMS) {
    const saved = await db.item.upsert({ where: { code: item.code }, update: item, create: item });
    for (const eu of extraUnits) {
      await db.itemUnit.upsert({
        where: { itemId_unitCode: { itemId: saved.id, unitCode: eu.unitCode } },
        update: { factor: eu.factor },
        create: { itemId: saved.id, ...eu },
      });
    }
  }
}

async function seedBoms() {
  const items = Object.fromEntries((await db.item.findMany()).map((i) => [i.code, i]));
  for (const bom of BOMS) {
    const data = {
      outputItemId: items[bom.outputCode].id,
      name: bom.name,
      batchOutputQty: bom.batchOutputQty,
      toleranceBp: bom.toleranceBp,
    };
    // Replace the lines each time so a rerun always matches the data above.
    const existing = await db.bom.findFirst({ where: { name: bom.name } });
    const saved = existing
      ? await db.bom.update({ where: { id: existing.id }, data })
      : await db.bom.create({ data });
    await db.bomLine.deleteMany({ where: { bomId: saved.id } });
    await db.bomLine.createMany({
      data: bom.lines.map((l) => ({
        bomId: saved.id,
        materialItemId: items[l.materialCode].id,
        qtyPerBatch: l.qtyPerBatch,
      })),
    });
  }
}

async function seedParties() {
  const users = Object.fromEntries((await db.user.findMany()).map((u) => [u.username, u]));
  for (const { salesman, ...c } of CUSTOMERS) {
    const data = { ...c, salesmanId: users[salesman].id };
    await db.customer.upsert({ where: { code: c.code }, update: data, create: data });
  }
  for (const s of SUPPLIERS) {
    await db.supplier.upsert({ where: { code: s.code }, update: s, create: s });
  }
}

// Opening stock is only added to an item that has no movements yet. Once
// transactions exist, rerunning the seed leaves the ledger alone; use
// `npm run db:reset` to start the benchmark again from scratch.
async function seedOpeningStock() {
  const date = istDayStart(currentMonth().from);
  const admin = await db.user.findUnique({ where: { username: "admin" } });
  let added = 0;
  for (const o of OPENING_STOCK) {
    const item = await db.item.findUnique({ where: { code: o.code } });
    const hasMovements = await db.stockMovement.count({ where: { itemId: item.id } });
    if (hasMovements) continue;
    await db.stockMovement.create({
      data: {
        itemId: item.id,
        date,
        qty: o.qty,
        valuePaisa: o.valuePaisa,
        sourceType: "OPENING",
        sourceRef: "OPENING",
        note: "Opening balance (section 5 benchmark)",
        createdById: admin.id,
      },
    });
    added++;
  }
  return added;
}

async function main() {
  await seedUsers();
  await seedCompanyAndUnits();
  await seedItems();
  await seedBoms();
  await seedParties();
  const opening = await seedOpeningStock();
  console.log(
    `Seeded ${USERS.length} users, ${UNITS.length} units, ${ITEMS.length} items, ` +
      `${BOMS.length} BOM, ${CUSTOMERS.length} customers, ${SUPPLIERS.length} suppliers, ` +
      `opening stock for ${opening} items. Test password: ${TEST_PASSWORD}`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
