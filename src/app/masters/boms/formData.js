// Loads the dropdown data the BOM form needs. Server-only.
import "server-only";
import { db } from "@/lib/db";
import { unitsForItem } from "@/lib/units";

export async function loadBomFormOptions() {
  const [products, materialRows] = await Promise.all([
    db.item.findMany({ where: { type: "FINISHED", active: true }, orderBy: { name: "asc" } }),
    db.item.findMany({
      where: { type: { in: ["RAW", "PACKAGING"] }, active: true },
      include: { extraUnits: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    }),
  ]);

  const materials = materialRows.map((m) => ({
    id: m.id,
    name: m.name,
    displayUnitCode: m.displayUnitCode,
    // Display unit first so it is the default choice.
    units: unitsForItem(m)
      .map((u) => u.code)
      .sort((a, b) => (a === m.displayUnitCode ? -1 : b === m.displayUnitCode ? 1 : 0)),
  }));

  return {
    products: products.map((p) => ({ id: p.id, name: p.name })),
    materials,
  };
}
