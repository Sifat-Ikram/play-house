const express = require("express");
const router = express.Router();

const imageController = require("../controllers/inventoryImage.controller");
const { requirePermission } = require("../middleware/admin.middleware");

// Automatically search, upload and save images.
router.post(
  "/collect",
  requirePermission("inventory:write"),
  imageController.collectInventoryImages,
);

// Existing CRUD routes — keep these.
router.post(
  "/",
  requirePermission("inventory:write"),
  imageController.createInventoryImage,
);
router.get("/inventory/:inventoryId", imageController.getImagesByInventoryId);
router.get("/:id", imageController.getInventoryImageById);
router.patch(
  "/:id",
  requirePermission("inventory:write"),
  imageController.updateInventoryImage,
);
router.delete(
  "/:id",
  requirePermission("inventory:write"),
  imageController.deleteInventoryImage,
);

module.exports = router;
