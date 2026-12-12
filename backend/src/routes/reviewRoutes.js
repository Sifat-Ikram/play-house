const express = require("express");
const router = express.Router();
const reviewController = require("../controllers/reviewController");
const { requireAuth } = require("../middleware/auth.middleware");
const { requirePermission } = require("../middleware/admin.middleware");
const { rateLimit } = require("../middleware/rateLimit.middleware");

// Review routes bound to product_id
router.get("/products/:productId/reviews", reviewController.getProductReviews);
router.post(
  "/products/:productId/reviews",
  requireAuth,
  rateLimit({ name: "review", max: 10, windowMinutes: 60 }),
  reviewController.createReview,
);
router.put(
  "/products/:productId/reviews/:reviewId",
  requireAuth,
  reviewController.updateReview,
);
router.delete(
  "/products/:productId/reviews/:reviewId",
  requireAuth,
  reviewController.deleteReview,
);
router.get("/top-rated", reviewController.getTopRatedReviews);

// Replies are written by the shop, never by anonymous visitors.
router.post(
  "/reviews/:reviewId/replies",
  requirePermission("reviews:write"),
  reviewController.createReply,
);
router.put(
  "/replies/:replyId",
  requirePermission("reviews:write"),
  reviewController.updateReply,
);
router.delete(
  "/replies/:replyId",
  requirePermission("reviews:write"),
  reviewController.deleteReply,
);

module.exports = router;
