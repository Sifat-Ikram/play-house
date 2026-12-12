const express = require("express");
const multer = require("multer");
const router = express.Router();
const adminController = require("../controllers/admin.controller");
const adminOrderController = require("../controllers/adminOrder.controller");
const adminPaymentController = require("../controllers/adminPayment.controller");
const adminCourierController = require("../controllers/adminCourier.controller");
const adminDeliveryZoneController = require("../controllers/adminDeliveryZone.controller");
const { uploadImage } = require("../controllers/upload.controller");
const {
  requirePermission,
  requireAdmin,
  allow,
} = require("../middleware/admin.middleware");
const { validate } = require("../middleware/validate.middleware");
const { roleSchema, deliveryZoneSchema } = require("../utils/validators");
const analyticsController = require("../controllers/adminAnalytics.controller");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/"))
      return cb(new Error("Only image files are allowed"));
    cb(null, true);
  },
});

// admin / staff / viewer সবাই ঢুকতে পারবে; লেখার জন্য আলাদা permission
router.use(requirePermission("read"));

router.get("/stats", adminController.getStats);

// Users: privacy-র জন্য শুধু admin
router.get("/users", requireAdmin, adminController.listUsers);
router.patch(
  "/users/:id/role",
  requireAdmin,
  validate(roleSchema),
  adminController.updateUserRole,
);

router.get("/products", adminController.listProducts);
router.get("/products/:id", adminController.getProduct);
router.patch(
  "/products/:id/featured",
  allow("catalog:write"),
  adminController.setFeatured,
);

router.post(
  "/inventory",
  allow("inventory:write"),
  adminController.createInventory,
);
router.put(
  "/inventory/:id",
  allow("inventory:write"),
  adminController.updateInventory,
);
router.delete("/inventory/:id", allow("*"), adminController.deleteInventory);

router.get("/orders", adminOrderController.listOrders);
router.get("/orders/:id", adminOrderController.getOrder);
router.patch(
  "/orders/:id/status",
  allow("orders:write"),
  adminOrderController.updateStatus,
);

// Payments: only an admin may verify money or record a refund.
router.get("/payments", requireAdmin, adminPaymentController.listPayments);
router.get(
  "/payments/awaiting",
  requireAdmin,
  adminPaymentController.listAwaiting,
);
router.post(
  "/payments/expire",
  requireAdmin,
  adminPaymentController.expireNow,
);
router.patch(
  "/payments/:id/verify",
  requireAdmin,
  adminPaymentController.verifyPayment,
);
router.post(
  "/orders/:id/refunds",
  requireAdmin,
  adminPaymentController.createRefund,
);

// Courier: staff with order access can send and refresh parcels.
router.get("/courier/status", adminCourierController.status);
router.post(
  "/orders/:id/courier",
  allow("orders:write"),
  adminCourierController.dispatch,
);
router.post(
  "/orders/:id/courier/sync",
  allow("orders:write"),
  adminCourierController.sync,
);

// Delivery zones set the shipping price used at checkout. Only an admin can
// change them; staff and viewers can read.
router.get("/delivery-zones", adminDeliveryZoneController.list);
router.post(
  "/delivery-zones",
  requireAdmin,
  validate(deliveryZoneSchema),
  adminDeliveryZoneController.create,
);
router.put(
  "/delivery-zones/:id",
  requireAdmin,
  validate(deliveryZoneSchema),
  adminDeliveryZoneController.update,
);
router.patch(
  "/delivery-zones/:id/default",
  requireAdmin,
  adminDeliveryZoneController.setDefault,
);
router.delete(
  "/delivery-zones/:id",
  requireAdmin,
  adminDeliveryZoneController.remove,
);

router.get("/carts", adminOrderController.listCarts);
router.put(
  "/carts/:id",
  allow("carts:write"),
  adminOrderController.updateCartItem,
);
router.delete(
  "/carts/:id",
  allow("carts:write"),
  adminOrderController.deleteCartItem,
);

router.get("/analytics", analyticsController.analytics);
router.get("/low-stock", analyticsController.lowStock);
router.get("/export/:type", analyticsController.exportCsv);

router.post(
  "/upload",
  allow("inventory:write"),
  upload.single("file"),
  uploadImage,
);

module.exports = router;
