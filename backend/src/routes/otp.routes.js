const express = require("express");
const router = express.Router();
const controller = require("../controllers/otp.controller");
const { rateLimit } = require("../middleware/rateLimit.middleware");

router.post(
  "/request",
  rateLimit({ name: "otp_request", max: 5, windowMinutes: 15 }),
  controller.requestOtp,
);

router.post(
  "/verify",
  rateLimit({ name: "otp_verify", max: 10, windowMinutes: 15 }),
  controller.verifyOtp,
);

module.exports = router;
