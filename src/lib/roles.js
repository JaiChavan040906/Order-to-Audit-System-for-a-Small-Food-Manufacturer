// Single source of truth for who may open which part of the app.
// Used by the proxy (fast redirect) and by each section layout (real check).

export const ROLES = ["SALESMAN", "ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER"];

export const ROLE_LABELS = {
  SALESMAN: "Salesman",
  ADMIN: "Factory admin",
  PRODUCTION: "Production supervisor",
  ACCOUNTANT: "Accountant / auditor",
  OWNER: "Owner",
};

// Where each role lands after login.
export const ROLE_HOME = {
  SALESMAN: "/sales",
  ADMIN: "/admin",
  PRODUCTION: "/production",
  ACCOUNTANT: "/accounts",
  OWNER: "/owner",
};

// Which roles may OPEN each section. The owner can look at everything.
export const SECTION_ROLES = {
  "/sales": ["SALESMAN", "OWNER"],
  "/admin": ["ADMIN", "OWNER"],
  "/production": ["PRODUCTION", "ADMIN", "ACCOUNTANT", "OWNER"],
  "/accounts": ["ACCOUNTANT", "ADMIN", "OWNER"],
  "/owner": ["OWNER"],
  "/masters": ["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER"],
  "/stock": ["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER"],
  "/purchases": ["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER"],
};

// Which roles may CHANGE data. Opening a page is not the same as editing it:
// the accountant and owner can read masters but not change them.
export const EDIT_ROLES = {
  masters: ["ADMIN"], // items, customers, suppliers
  bom: ["ADMIN", "PRODUCTION"], // recipes
  stock: ["ADMIN", "PRODUCTION"], // stock adjustments
  purchases: ["ADMIN", "PRODUCTION"], // record material received
  purchaseCancel: ["ADMIN"], // cancel a posted purchase
  production: ["PRODUCTION", "ADMIN"], // start and complete production runs
  productionCancel: ["ADMIN"], // cancel a production run
};

export function canEdit(role, area) {
  return EDIT_ROLES[area].includes(role);
}

// Menu shown in the header for each role.
export const NAV = {
  SALESMAN: [{ href: "/sales", label: "Orders" }],
  ADMIN: [
    { href: "/admin", label: "Home" },
    { href: "/production", label: "Production" },
    { href: "/purchases", label: "Purchases" },
    { href: "/stock", label: "Stock" },
    { href: "/masters", label: "Masters" },
    { href: "/accounts", label: "Reports" },
  ],
  PRODUCTION: [
    { href: "/production", label: "Production runs" },
    { href: "/purchases", label: "Purchases" },
    { href: "/stock", label: "Stock" },
    { href: "/masters/boms", label: "BOM" },
    { href: "/masters/items", label: "Items" },
  ],
  ACCOUNTANT: [
    { href: "/accounts", label: "Reports" },
    { href: "/production", label: "Production" },
    { href: "/purchases", label: "Purchases" },
    { href: "/stock", label: "Stock" },
    { href: "/masters", label: "Masters" },
  ],
  OWNER: [
    { href: "/owner", label: "Dashboard" },
    { href: "/admin", label: "Sales desk" },
    { href: "/production", label: "Production" },
    { href: "/purchases", label: "Purchases" },
    { href: "/stock", label: "Stock" },
    { href: "/accounts", label: "Reports" },
    { href: "/masters", label: "Masters" },
  ],
};

export function sectionFor(pathname) {
  return Object.keys(SECTION_ROLES).find(
    (s) => pathname === s || pathname.startsWith(s + "/")
  );
}

export function canAccess(role, pathname) {
  const section = sectionFor(pathname);
  if (!section) return true; // not a protected section
  return SECTION_ROLES[section].includes(role);
}
