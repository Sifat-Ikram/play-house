const model = require("../models/engagement.model");
const registry = require("../models/giftRegistry.model");
const loyalty = require("../models/loyalty.model");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

// ---------- wishlist ----------
const wishlist = async (req, res) => {
  try {
    ok(res, await model.listWishlist(req.user.id));
  } catch (e) {
    fail(res, e);
  }
};

const addWishlist = async (req, res) => {
  try {
    ok(res, await model.addWishlist(req.user.id, req.body?.product_id), 201);
  } catch (e) {
    fail(res, e);
  }
};

const removeWishlist = async (req, res) => {
  try {
    const row = await model.removeWishlist(req.user.id, req.params.productId);
    if (!row) {
      return res.status(404).json({ success: false, message: "Not in your wishlist" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const syncWishlist = async (req, res) => {
  try {
    ok(res, await model.syncWishlist(req.user.id, req.body?.product_ids));
  } catch (e) {
    fail(res, e);
  }
};

// ---------- recently viewed ----------
const addView = async (req, res) => {
  try {
    ok(res, await model.recordView(req.user.id, req.body?.product_id), 201);
  } catch (e) {
    fail(res, e);
  }
};

const recentlyViewed = async (req, res) => {
  try {
    ok(res, await model.listRecentlyViewed(req.user.id, req.query.limit));
  } catch (e) {
    fail(res, e);
  }
};

// ---------- compare ----------
const getComparison = async (req, res) => {
  try {
    ok(res, await model.getComparison(req.user.id));
  } catch (e) {
    fail(res, e);
  }
};

const saveComparison = async (req, res) => {
  try {
    ok(res, await model.saveComparison(req.user.id, req.body?.product_ids));
  } catch (e) {
    fail(res, e);
  }
};

// ---------- discover ----------
const recommendations = async (req, res) => {
  try {
    ok(res, await model.recommendations(req.params.productId));
  } catch (e) {
    fail(res, e);
  }
};

const giftFinder = async (req, res) => {
  try {
    ok(
      res,
      await model.giftFinder({
        minAge: req.query.minAge,
        maxAge: req.query.maxAge,
        interest: req.query.interest,
        occasion: req.query.occasion,
        budget: req.query.budget,
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};

const collections = async (req, res) => {
  try {
    ok(res, await model.listCollections(true));
  } catch (e) {
    fail(res, e);
  }
};

const collection = async (req, res) => {
  try {
    ok(res, await model.getCollection(req.params.slug));
  } catch (e) {
    fail(res, e);
  }
};

const bundles = async (req, res) => {
  try {
    ok(res, await model.listBundles(true));
  } catch (e) {
    fail(res, e);
  }
};

const bundle = async (req, res) => {
  try {
    ok(res, await model.getBundle(req.params.slug));
  } catch (e) {
    fail(res, e);
  }
};

// ---------- gift registry ----------
const myRegistries = async (req, res) => {
  try {
    ok(res, await registry.listMine(req.user.id));
  } catch (e) {
    fail(res, e);
  }
};

const createRegistry = async (req, res) => {
  try {
    ok(res, await registry.createRegistry(req.user.id, req.body || {}), 201);
  } catch (e) {
    fail(res, e);
  }
};

const removeRegistry = async (req, res) => {
  try {
    const row = await registry.removeRegistry(req.user.id, req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: "Registry not found" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const publicRegistry = async (req, res) => {
  try {
    ok(res, await registry.getBySlug(req.params.slug));
  } catch (e) {
    fail(res, e);
  }
};

const addRegistryItem = async (req, res) => {
  try {
    ok(
      res,
      await registry.addItem(req.user.id, req.params.id, req.body || {}),
      201,
    );
  } catch (e) {
    fail(res, e);
  }
};

const removeRegistryItem = async (req, res) => {
  try {
    const row = await registry.removeItem(
      req.user.id,
      req.params.id,
      req.params.itemId,
    );
    if (!row) {
      return res.status(404).json({ success: false, message: "Gift not found" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const markRegistryItem = async (req, res) => {
  try {
    ok(
      res,
      await registry.markPurchased(
        req.params.slug,
        req.params.itemId,
        req.body?.buyer_name,
      ),
    );
  } catch (e) {
    fail(res, e);
  }
};

// ---------- loyalty and referrals ----------
const myLoyalty = async (req, res) => {
  try {
    ok(res, await loyalty.getSummary(req.user.id));
  } catch (e) {
    fail(res, e);
  }
};

const claimReferral = async (req, res) => {
  try {
    ok(res, await loyalty.claimReferral(req.user.id, req.body?.code));
  } catch (e) {
    fail(res, e);
  }
};

module.exports = {
  wishlist,
  addWishlist,
  removeWishlist,
  syncWishlist,
  addView,
  recentlyViewed,
  getComparison,
  saveComparison,
  recommendations,
  giftFinder,
  collections,
  collection,
  bundles,
  bundle,
  myRegistries,
  createRegistry,
  removeRegistry,
  publicRegistry,
  addRegistryItem,
  removeRegistryItem,
  markRegistryItem,
  myLoyalty,
  claimReferral,
};
