// Safe for client and server.
export const VENDOR_ROLES = ["manufacturer", "exporter", "trader"];
export const BUYER_ROLES = ["user", "buyer"];
export const PARTNER_ROLES = [...VENDOR_ROLES, "3pl", "buyer"];

/** These partners cannot sign up by themselves: an admin invites them. */
export const INVITED_ROLES = [...VENDOR_ROLES, "3pl"];

export const ROLE_LABELS = {
  user: "Customer",
  buyer: "Buyer",
  manufacturer: "Manufacturer",
  exporter: "Exporter",
  trader: "Trader",
  "3pl": "Logistics (3PL)",
  admin: "Admin",
};

/** Links shown in the top bar of a partner portal. */
export const portalNav = (home) => [[home, home === "/logistics" ? "Shipments" : "Orders"], [`${home}/profile`, "Profile"]];

/** Each role's own profile page. */
export const profileForRole = (role) => {
  if (role === "admin") return "/admin/profile";
  if (VENDOR_ROLES.includes(role)) return "/manufacturer/profile";
  if (role === "3pl") return "/logistics/profile";
  return "/user/profile";
};

/** Where each role lands after signing in. */
export const homeForRole = (role) => {
  if (role === "admin") return "/admin";
  if (VENDOR_ROLES.includes(role)) return "/manufacturer";
  if (role === "3pl") return "/logistics";
  if (role === "buyer") return "/user/profile";
  return "/";
};
