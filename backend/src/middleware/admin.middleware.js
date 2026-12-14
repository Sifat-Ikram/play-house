const { pool } = require("../config/db");
const { requireAuth } = require("./auth.middleware");

const PERMISSIONS = {
  admin: ["*"],
  staff: [
    "read",
    "catalog:write",
    "inventory:write",
    "orders:write",
    "carts:write",
    "reviews:write",
    "suppliers:write",
    "purchase:write",
    "marketing:write",
  ],
  viewer: ["read"],
};

// All permission names an admin can give to one staff user.
const ALL_PERMISSIONS = [
  "read",
  "catalog:write",
  "inventory:write",
  "orders:write",
  "carts:write",
  "reviews:write",
  "payments:write",
  "settings:write",
  "customers:read",
  "reports:read",
  "templates:write",
  "suppliers:write",
  "purchase:write",
  "expenses:write",
  "crm:write",
  "audit:read",
  "finance:read",
  "marketing:write",
];

const parsePermissions = (value) => {
  if (!value) return null;
  if (Array.isArray(value)) return value.filter((p) => ALL_PERMISSIONS.includes(p));
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((p) => ALL_PERMISSIONS.includes(p));
  } catch {
    return null;
  }
};

// Rule: admin = everything. If a user has custom permissions, use only those.
// If not, use the role defaults above. Old staff users keep full staff access.
const can = (role, perm, customPermissions) => {
  if (!PERMISSIONS[role]) return false;
  if (PERMISSIONS[role].includes("*")) return true;
  const list = parsePermissions(customPermissions);
  if (list) return list.includes(perm) || list.includes("*");
  return PERMISSIONS[role].includes(perm);
};

const loadRole = async (req, res, next) => {
  try {
    if (req.userRole) return next();

    const result = await pool.query(
      "SELECT role, permissions FROM users WHERE id = $1",
      [req.user.id],
    );
    const row = result.rows[0];
    const role = row?.role;

    if (!role || !PERMISSIONS[role]) {
      return res
        .status(403)
        .json({ success: false, message: "Admin panel access required" });
    }

    req.userRole = role;
    req.userPermissions = parsePermissions(row?.permissions);
    next();
  } catch (error) {
    next(error);
  }
};

const allow = (perm) => (req, res, next) => {
  if (!can(req.userRole, perm, req.userPermissions)) {
    return res.status(403).json({
      success: false,
      message:
        req.userRole === "viewer"
          ? "View-only account: changes are disabled"
          : "You don't have permission to do this",
    });
  }
  next();
};

const requirePermission = (perm) => [requireAuth, loadRole, allow(perm)];

const requireAdmin = requirePermission("*");

module.exports = {
  requirePermission,
  requireAdmin,
  allow,
  loadRole,
  can,
  ALL_PERMISSIONS,
  parsePermissions,
};
