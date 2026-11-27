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

// Which roles may open each section. The owner can look at everything.
export const SECTION_ROLES = {
  "/sales": ["SALESMAN", "OWNER"],
  "/admin": ["ADMIN", "OWNER"],
  "/production": ["PRODUCTION", "OWNER"],
  "/accounts": ["ACCOUNTANT", "ADMIN", "OWNER"],
  "/owner": ["OWNER"],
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
