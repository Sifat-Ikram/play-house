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
const platformController = require("../controllers/platform.controller");
const emailTemplateController = require("../controllers/emailTemplate.controller");
const supplierController = require("../controllers/supplier.controller");
const purchaseOrderController = require("../controllers/purchaseOrder.controller");
const inventoryToolsController = require("../controllers/inventoryTools.controller");
const expenseController = require("../controllers/expense.controller");
const crmController = require("../controllers/crm.controller");
const financialController = require("../controllers/financial.controller");
const engagementAdmin = require("../controllers/engagementAdmin.controller");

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
router.get(
  "/users/:id/profile",
  requireAdmin,
  adminController.getCustomerProfile,
);
router.patch(
  "/users/:id/permissions",
  requireAdmin,
  adminController.updateUserPermissions,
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

// Store settings, coupons, support tickets, product questions and reports.
router.get("/settings", platformController.getSettings);
router.put("/settings", allow("*"), platformController.saveSettings);

router.get("/coupons", platformController.listCoupons);
router.post(
  "/coupons",
  allow("catalog:write"),
  platformController.createCoupon,
);
router.put(
  "/coupons/:id",
  allow("catalog:write"),
  platformController.updateCoupon,
);
router.delete("/coupons/:id", allow("*"), platformController.deleteCoupon);

router.get("/support-tickets", platformController.listTickets);
router.patch(
  "/support-tickets/:id",
  allow("orders:write"),
  platformController.updateTicket,
);

router.get("/questions", platformController.listAllQuestions);
router.patch(
  "/questions/:id",
  allow("catalog:write"),
  platformController.answerQuestion,
);

router.get("/reports/profit", platformController.profit);
router.get("/reports/export/:type", platformController.exportCsv);

// Email templates: admin edits the words. Built-in text stays as fallback.
router.get("/email-templates", allow("templates:write"), emailTemplateController.list);
router.post(
  "/email-templates/preview",
  allow("templates:write"),
  emailTemplateController.preview,
);
router.put(
  "/email-templates/:key",
  allow("templates:write"),
  emailTemplateController.save,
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

// Phase 3: suppliers and purchase orders.
router.get("/suppliers", supplierController.list);
router.get("/suppliers/:id", supplierController.get);
router.post("/suppliers", allow("suppliers:write"), supplierController.create);
router.put(
  "/suppliers/:id",
  allow("suppliers:write"),
  supplierController.update,
);
router.delete("/suppliers/:id", requireAdmin, supplierController.remove);
router.post(
  "/suppliers/:id/products",
  allow("suppliers:write"),
  supplierController.linkProduct,
);
router.delete(
  "/suppliers/:id/products/:productId",
  allow("suppliers:write"),
  supplierController.unlinkProduct,
);

router.get("/purchase-orders", purchaseOrderController.list);
router.get("/purchase-orders/:id", purchaseOrderController.get);
router.post(
  "/purchase-orders",
  allow("purchase:write"),
  purchaseOrderController.create,
);
router.post(
  "/purchase-orders/:id/receive",
  allow("purchase:write"),
  purchaseOrderController.receive,
);
router.post(
  "/purchase-orders/:id/cancel",
  allow("purchase:write"),
  purchaseOrderController.cancel,
);

// Phase 3: barcode lookup, stock alerts and manual stock changes.
router.get("/inventory/lookup", inventoryToolsController.lookup);
router.get("/inventory-alerts", inventoryToolsController.alerts);
router.get("/inventory/:id/movements", inventoryToolsController.movements);
router.patch(
  "/inventory/:id/barcode",
  allow("inventory:write"),
  inventoryToolsController.setBarcode,
);
router.post(
  "/inventory/:id/adjust",
  allow("inventory:write"),
  inventoryToolsController.adjust,
);

// Phase 3: expenses.
router.get("/expense-categories", expenseController.categories);
router.post(
  "/expense-categories",
  allow("expenses:write"),
  expenseController.createCategory,
);
router.delete(
  "/expense-categories/:id",
  allow("expenses:write"),
  expenseController.removeCategory,
);
router.get("/expenses", expenseController.list);
router.post("/expenses", allow("expenses:write"), expenseController.create);
router.put("/expenses/:id", allow("expenses:write"), expenseController.update);
router.delete("/expenses/:id", requireAdmin, expenseController.remove);

// Phase 3: customer relationship data.
router.get("/customers", allow("customers:read"), crmController.list);
router.get("/customers/segments", allow("customers:read"), crmController.segments);
router.get("/customers/:id", allow("customers:read"), crmController.get);
router.post(
  "/customers/:id/notes",
  allow("crm:write"),
  crmController.addNote,
);
router.delete("/customer-notes/:id", requireAdmin, crmController.removeNote);
router.put(
  "/customers/:id/preferences",
  allow("crm:write"),
  crmController.savePreferences,
);

// Phase 3: money report and the activity log.
router.get("/reports/financial", allow("finance:read"), financialController.summary);
router.get("/audit", allow("audit:read"), financialController.audit);

// Phase 2: campaigns, collections, bundles, review moderation and recovery.
router.get("/promotions", allow("marketing:write"), engagementAdmin.listPromotions);
router.post("/promotions", allow("marketing:write"), engagementAdmin.createPromotion);
router.put("/promotions/:id", allow("marketing:write"), engagementAdmin.updatePromotion);
router.delete("/promotions/:id", requireAdmin, engagementAdmin.removePromotion);

router.get("/collections", engagementAdmin.listCollections);
router.post(
  "/collections",
  allow("catalog:write"),
  engagementAdmin.createCollection,
);
router.put(
  "/collections/:id",
  allow("catalog:write"),
  engagementAdmin.updateCollection,
);
router.delete("/collections/:id", requireAdmin, engagementAdmin.removeCollection);

router.get("/bundles", engagementAdmin.listBundles);
router.post("/bundles", allow("catalog:write"), engagementAdmin.createBundle);
router.put("/bundles/:id", allow("catalog:write"), engagementAdmin.updateBundle);
router.delete("/bundles/:id", requireAdmin, engagementAdmin.removeBundle);

router.get("/reviews", allow("reviews:write"), engagementAdmin.listReviews);
router.patch(
  "/reviews/:id",
  allow("reviews:write"),
  engagementAdmin.moderateReview,
);
router.get("/registries", allow("crm:write"), engagementAdmin.listRegistries);
router.get("/abandoned-carts", allow("orders:write"), engagementAdmin.abandonedCarts);
router.post(
  "/abandoned-carts/run",
  allow("orders:write"),
  engagementAdmin.runAbandonedCarts,
);
router.get("/providers", engagementAdmin.providerStatus);

module.exports = router;
