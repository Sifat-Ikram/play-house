const express = require("express");
const inventoryController = require("../controllers/inventory.controller");
const { requirePermission } = require("../middleware/admin.middleware");

const router = express.Router();

// Specific routes MUST come before parameterized /:id routes
router.get("/featured", inventoryController.getFeaturedInventories);
router.get("/wholesale", inventoryController.getWholesaleProducts);
router.patch(
  "/wholesale/:id",
  requirePermission("inventory:write"),
  inventoryController.updateInventoryWholesale,
);

router.post(
  "/",
  requirePermission("inventory:write"),
  inventoryController.createInventory,
);
router.get("/product/:productId", inventoryController.getInventoryByProductId);
router.get("/:id", inventoryController.getInventoryById);
router.patch(
  "/:id",
  requirePermission("inventory:write"),
  inventoryController.updateInventory,
);
router.delete(
  "/:id",
  requirePermission("*"),
  inventoryController.deleteInventory,
);

module.exports = router;
