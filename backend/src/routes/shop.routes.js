const express = require("express");
const router = express.Router();
const controller = require("../controllers/engagement.controller");
const { requireAuth } = require("../middleware/auth.middleware");
const { optionalAuth } = require("../middleware/optionalAuth.middleware");

// Wishlist: saved to the customer account.
router.get("/wishlist", requireAuth, controller.wishlist);
router.post("/wishlist", requireAuth, controller.addWishlist);
router.post("/wishlist/sync", requireAuth, controller.syncWishlist);
router.delete("/wishlist/:productId", requireAuth, controller.removeWishlist);

// Recently viewed toys.
router.get("/recently-viewed", requireAuth, controller.recentlyViewed);
router.post("/recently-viewed", requireAuth, controller.addView);

// Comparison list for the signed-in customer.
router.get("/compare", requireAuth, controller.getComparison);
router.put("/compare", requireAuth, controller.saveComparison);

// Discovery.
router.get("/recommendations/:productId", controller.recommendations);
router.get("/gift-finder", controller.giftFinder);
router.get("/collections", controller.collections);
router.get("/collections/:slug", controller.collection);
router.get("/bundles", controller.bundles);
router.get("/bundles/:slug", controller.bundle);

// Gift registry. The public page needs no login; changes do.
router.get("/registries/mine", requireAuth, controller.myRegistries);
router.post("/registries", requireAuth, controller.createRegistry);
router.delete("/registries/:id", requireAuth, controller.removeRegistry);
router.post("/registries/:id/items", requireAuth, controller.addRegistryItem);
router.delete(
  "/registries/:id/items/:itemId",
  requireAuth,
  controller.removeRegistryItem,
);
router.get("/registries/:slug", controller.publicRegistry);
router.post("/registries/:slug/items/:itemId/purchased", controller.markRegistryItem);

// Loyalty points and referrals.
router.get("/loyalty", requireAuth, controller.myLoyalty);
router.post("/referrals/claim", requireAuth, controller.claimReferral);

module.exports = router;
