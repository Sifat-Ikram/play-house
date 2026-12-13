const express = require("express");
const router = express.Router();
const controller = require("../controllers/platform.controller");
const { requireAuth } = require("../middleware/auth.middleware");

// Public store details used by checkout and the contact areas.
router.get("/settings", controller.settings);

// Coupon check before an order is placed. The order endpoint checks it again.
router.post("/coupons/validate", controller.checkCoupon);

// Support tickets: a guest can write in; a signed-in user sees their own list.
router.post("/support-tickets", controller.createTicket);
router.get("/support-tickets/mine", requireAuth, controller.myTickets);

// Product questions and answers.
router.get("/questions/:productId", controller.listQuestions);
router.post("/questions/:productId", controller.askQuestion);

module.exports = router;
