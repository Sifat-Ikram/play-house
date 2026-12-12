const express = require("express");
const router = express.Router();
const comboController = require("../controllers/combo.controller");
const { requirePermission } = require("../middleware/admin.middleware");

router.post("/", requirePermission("catalog:write"), comboController.createCombo);
router.get("/", comboController.getAllCombos);
router.get("/:id", comboController.getComboById);
router.put(
  "/:id",
  requirePermission("catalog:write"),
  comboController.updateCombo,
);
router.delete(
  "/:id",
  requirePermission("*"),
  comboController.deleteCombo,
);

module.exports = router;
