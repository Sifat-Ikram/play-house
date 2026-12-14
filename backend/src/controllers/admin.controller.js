const adminService = require("../services/admin.service");
const { logAudit } = require("../services/audit.service");

const failWith = (res, error) => {
  if (error.code === "23505") {
    return res.status(409).json({
      success: false,
      message: "Duplicate value (e.g. SKU already exists)",
    });
  }
  if (error.code === "23503") {
    return res.status(409).json({
      success: false,
      message:
        "This item is referenced elsewhere (e.g. in an order) and cannot be deleted",
    });
  }
  return res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });
};

// audit: { action, targetType, targetId?(req, data), after?(data) }
const respond =
  (fn, successStatus = 200, audit = null) =>
  async (req, res) => {
    try {
      const data = await fn(req);

      if (audit) {
        await logAudit({
          req,
          action: audit.action,
          targetType: audit.targetType,
          targetId: audit.targetId
            ? audit.targetId(req, data)
            : (data?.id ?? req.params.id),
          after: audit.after ? audit.after(data) : null,
        });
      }

      return res.status(successStatus).json({ success: true, data });
    } catch (error) {
      return failWith(res, error);
    }
  };

module.exports = {
  getStats: respond(() => adminService.getStats()),
  listUsers: respond(() => adminService.listUsers()),
  listProducts: respond((req) => adminService.listProducts(req.query.q)),
  getProduct: respond((req) => adminService.getProduct(req.params.id)),
  setFeatured: respond(
    (req) => adminService.setFeatured(req.params.id, req.body.featured),
    200,
    {
      action: "product.featured_changed",
      targetType: "product",
      targetId: (req) => req.params.id,
      after: (data) => data,
    },
  ),
  createInventory: respond(
    (req) => adminService.createInventory(req.body),
    201,
    { action: "inventory.created", targetType: "inventory" },
  ),
  updateInventory: respond(
    (req) => adminService.updateInventory(req.params.id, req.body),
    200,
    {
      action: "inventory.updated",
      targetType: "inventory",
      targetId: (req) => req.params.id,
    },
  ),
  deleteInventory: respond(
    (req) => adminService.deleteInventory(req.params.id),
    200,
    {
      action: "inventory.deleted",
      targetType: "inventory",
      targetId: (req) => req.params.id,
    },
  ),
  updateUserRole: respond(
    (req) => adminService.updateUserRole(req.params.id, req.body.role, req.user.id),
    200,
    {
      action: "staff.role_changed",
      targetType: "user",
      targetId: (req) => req.params.id,
      after: (data) => ({ role: data?.role }),
    },
  ),
  getCustomerProfile: respond((req) =>
    adminService.getCustomerProfile(req.params.id),
  ),
  updateUserPermissions: respond(
    (req) =>
      adminService.updateUserPermissions(
        req.params.id,
        req.body.permissions,
        req.user.id,
      ),
    200,
    {
      action: "staff.permissions_changed",
      targetType: "user",
      targetId: (req) => req.params.id,
      after: (data) => ({ permissions: data?.permissions }),
    },
  ),
};
