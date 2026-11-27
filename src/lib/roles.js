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
  "/admin": ["ADMIN", "ACCOUNTANT", "OWNER"],
  "/production": ["PRODUCTION", "ADMIN", "ACCOUNTANT", "OWNER"],
  "/accounts": ["ACCOUNTANT", "ADMIN", "OWNER"],
  "/owner": ["OWNER"],
  "/masters": ["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER"],
  "/stock": ["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER"],
  "/purchases": ["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER"],
  "/costing": ["ADMIN", "PRODUCTION", "ACCOUNTANT", "OWNER"],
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
  sales: ["ADMIN"], // verify orders, raise invoices, record dispatch
  costing: ["ADMIN", "PRODUCTION"], // labour, gas/power booked to a run
  monthlyOverheads: ["ADMIN"], // rent, salaries shared over the month's output
};

export function canEdit(role, area) {
  return EDIT_ROLES[area].includes(role);
}

// Menu for each role, in groups. `icon` is a name looked up in
// src/components/Sidebar.jsx, so this file stays plain data.
const SALES_DESK = { href: "/admin", label: "Sales desk", icon: "orders", exact: true };
const ORDERS = { href: "/admin/orders", label: "Orders", icon: "list" };
const INVOICES = { href: "/admin/invoices", label: "Invoices", icon: "invoice" };
const PAYMENTS = { href: "/admin/payments", label: "Payments", icon: "wallet" };
const OUTSTANDING = { href: "/admin/receivables", label: "Outstanding", icon: "clock" };
const PRODUCTION = { href: "/production", label: "Production runs", icon: "factory" };
const PURCHASES = { href: "/purchases", label: "Purchases", icon: "truck" };
const STOCK = { href: "/stock", label: "Stock", icon: "boxes" };
const REPORTS = { href: "/accounts", label: "Reports", icon: "reports" };
const MASTERS = { href: "/masters", label: "Masters", icon: "settings" };
const COSTING = { href: "/costing", label: "Costing", icon: "calculator" };

export const NAV = {
  SALESMAN: [
    {
      items: [
        { href: "/sales", label: "My orders", icon: "list", exact: true },
        { href: "/sales/new", label: "New order", icon: "plus" },
      ],
    },
  ],
  ADMIN: [
    { items: [SALES_DESK, ORDERS, INVOICES] },
    { title: "Money", items: [PAYMENTS, OUTSTANDING] },
    { title: "Factory", items: [PRODUCTION, PURCHASES, STOCK, COSTING] },
    { title: "Office", items: [REPORTS, MASTERS] },
  ],
  PRODUCTION: [
    { items: [PRODUCTION, COSTING] },
    { title: "Materials", items: [PURCHASES, STOCK] },
    {
      title: "Recipes",
      items: [
        { href: "/masters/boms", label: "BOM (recipes)", icon: "recipe" },
        { href: "/masters/items", label: "Items", icon: "package" },
      ],
    },
  ],
  ACCOUNTANT: [
    { items: [REPORTS, INVOICES, PAYMENTS, OUTSTANDING] },
    { title: "View", items: [PRODUCTION, COSTING, PURCHASES, STOCK, MASTERS] },
  ],
  OWNER: [
    { items: [{ href: "/owner", label: "Dashboard", icon: "dashboard" }] },
    { title: "Sales", items: [SALES_DESK, ORDERS, INVOICES] },
    { title: "Money", items: [PAYMENTS, OUTSTANDING] },
    { title: "Factory", items: [PRODUCTION, PURCHASES, STOCK, COSTING] },
    { title: "Office", items: [REPORTS, MASTERS] },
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
