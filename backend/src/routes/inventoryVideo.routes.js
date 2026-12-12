const express = require("express");

const videoController = require("../controllers/inventoryVideo.controller");
const { requirePermission } = require("../middleware/admin.middleware");

const router = express.Router();

router.post(
  "/",
  requirePermission("inventory:write"),
  videoController.createInventoryVideo,
);

router.get("/inventory/:inventoryId", videoController.getVideosByInventoryId);

router.get("/:id", videoController.getInventoryVideoById);

router.patch(
  "/:id",
  requirePermission("inventory:write"),
  videoController.updateInventoryVideo,
);

router.delete(
  "/:id",
  requirePermission("inventory:write"),
  videoController.deleteInventoryVideo,
);

module.exports = router;
