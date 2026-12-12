const express = require("express");
const router = express.Router();
const controller = require("../controllers/payment.controller");
const { optionalAuth } = require("../middleware/optionalAuth.middleware");
const { rateLimit } = require("../middleware/rateLimit.middleware");

router.post(
  "/manual",
  optionalAuth,
  rateLimit({ name: "manual_payment", max: 10, windowMinutes: 15 }),
  controller.submitManual,
);

router.post(
  "/card/start",
  optionalAuth,
  rateLimit({ name: "card_payment", max: 10, windowMinutes: 15 }),
  controller.startCard,
);

// Local test gateway. Inactive in production (returns 404).
router.get("/mock/checkout", controller.mockCheckout);
router.post("/mock/checkout", controller.mockDecide);

// SSLCommerz redirects the browser (POST) and sends server IPNs here.
router.post("/sslcommerz/success", controller.success);
router.post("/sslcommerz/fail", controller.fail);
router.post("/sslcommerz/cancel", controller.cancel);
router.post("/sslcommerz/ipn", controller.ipn);

module.exports = router;
