const express = require("express");
const router = express.Router();
const controller = require("../controllers/setup.controller");
const { rateLimit } = require("../middleware/rateLimit.middleware");

// First-time setup runs once. After the store is locked these routes refuse.
router.get("/status", controller.status);
router.post(
  "/",
  rateLimit({ name: "setup", max: 5, windowMinutes: 60 }),
  controller.run,
);

module.exports = router;
