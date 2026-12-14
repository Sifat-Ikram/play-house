const { pool } = require("../config/db");
const env = require("../config/env");
const promotion = require("../models/promotion.model");
const engagement = require("../models/engagement.model");
const registry = require("../models/giftRegistry.model");
const abandonedCart = require("../services/abandonedCart.service");
const { logAudit } = require("../services/audit.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

// ---------- promotions ----------
const listPromotions = async (req, res) => {
  try {
    ok(res, await promotion.listPromotions());
  } catch (e) {
    fail(res, e);
  }
};

const createPromotion = async (req, res) => {
  try {
    const row = await promotion.createPromotion(req.body || {});
    await logAudit({
      req,
      action: "promotion.created",
      targetType: "promotion",
      targetId: row.id,
      after: { name: row.name, discount: row.discount_value },
    });
    ok(res, row, 201);
  } catch (e) {
    fail(res, e);
  }
};

const updatePromotion = async (req, res) => {
  try {
    const row = await promotion.updatePromotion(Number(req.params.id), req.body || {});
    if (!row) {
      return res.status(404).json({ success: false, message: "Promotion not found" });
    }
    await logAudit({
      req,
      action: "promotion.updated",
      targetType: "promotion",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const removePromotion = async (req, res) => {
  try {
    const row = await promotion.deletePromotion(req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: "Promotion not found" });
    }
    await logAudit({
      req,
      action: "promotion.deleted",
      targetType: "promotion",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

// ---------- collections ----------
const listCollections = async (req, res) => {
  try {
    const collections = await engagement.listCollections(false);
    const links = await pool.query(
      `SELECT collection_id, product_id FROM collection_products ORDER BY sort_order ASC;`,
    );
    ok(
      res,
      collections.map((collection) => ({
        ...collection,
        product_ids: links.rows
          .filter((row) => row.collection_id === collection.id)
          .map((row) => row.product_id),
      })),
    );
  } catch (e) {
    fail(res, e);
  }
};

const createCollection = async (req, res) => {
  try {
    const row = await promotion.createCollection(req.body || {});
    if (Array.isArray(req.body?.product_ids)) {
      await promotion.setCollectionProducts(row.id, req.body.product_ids);
    }
    await logAudit({
      req,
      action: "collection.created",
      targetType: "collection",
      targetId: row.id,
      after: { title: row.title },
    });
    ok(res, row, 201);
  } catch (e) {
    fail(res, e);
  }
};

const updateCollection = async (req, res) => {
  try {
    const row = await promotion.updateCollection(Number(req.params.id), req.body || {});
    if (!row) {
      return res.status(404).json({ success: false, message: "Collection not found" });
    }
    if (Array.isArray(req.body?.product_ids)) {
      await promotion.setCollectionProducts(row.id, req.body.product_ids);
    }
    await logAudit({
      req,
      action: "collection.updated",
      targetType: "collection",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const removeCollection = async (req, res) => {
  try {
    const row = await promotion.deleteCollection(req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: "Collection not found" });
    }
    await logAudit({
      req,
      action: "collection.deleted",
      targetType: "collection",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

// ---------- bundles ----------
const listBundles = async (req, res) => {
  try {
    const bundles = await promotion.listBundlesAdmin();
    const items = await pool.query(
      `SELECT bundle_id, product_id, quantity FROM bundle_items;`,
    );
    ok(
      res,
      bundles.map((bundle) => ({
        ...bundle,
        items: items.rows.filter((item) => item.bundle_id === bundle.id),
      })),
    );
  } catch (e) {
    fail(res, e);
  }
};

const createBundle = async (req, res) => {
  try {
    const row = await promotion.createBundle(req.body || {});
    if (Array.isArray(req.body?.items)) {
      await promotion.setBundleItems(row.id, req.body.items);
    }
    await logAudit({
      req,
      action: "bundle.created",
      targetType: "bundle",
      targetId: row.id,
      after: { title: row.title },
    });
    ok(res, row, 201);
  } catch (e) {
    fail(res, e);
  }
};

const updateBundle = async (req, res) => {
  try {
    const row = await promotion.updateBundle(Number(req.params.id), req.body || {});
    if (!row) {
      return res.status(404).json({ success: false, message: "Bundle not found" });
    }
    if (Array.isArray(req.body?.items)) {
      await promotion.setBundleItems(row.id, req.body.items);
    }
    await logAudit({
      req,
      action: "bundle.updated",
      targetType: "bundle",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const removeBundle = async (req, res) => {
  try {
    const row = await promotion.deleteBundle(req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: "Bundle not found" });
    }
    await logAudit({
      req,
      action: "bundle.deleted",
      targetType: "bundle",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

// ---------- reviews, registries, cart recovery ----------
const listReviews = async (req, res) => {
  try {
    const published =
      req.query.status === "published"
        ? true
        : req.query.status === "hidden"
          ? false
          : null;
    ok(res, await engagement.listReviewsForModeration({ published }));
  } catch (e) {
    fail(res, e);
  }
};

const moderateReview = async (req, res) => {
  try {
    const row = await engagement.setReviewPublished(
      req.params.id,
      req.body?.published !== false,
    );
    if (!row) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }
    await logAudit({
      req,
      action: "review.moderated",
      targetType: "review",
      targetId: row.review_id,
      after: { is_published: row.is_published },
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const listRegistries = async (req, res) => {
  try {
    ok(res, await registry.listAll());
  } catch (e) {
    fail(res, e);
  }
};

const abandonedCarts = async (req, res) => {
  try {
    ok(res, await abandonedCart.listRecent());
  } catch (e) {
    fail(res, e);
  }
};

const runAbandonedCarts = async (req, res) => {
  try {
    ok(res, await abandonedCart.sweep());
  } catch (e) {
    fail(res, e);
  }
};

// Which provider keys are filled in. Values are never returned.
const providerStatus = async (req, res) => {
  const has = (value) => Boolean(String(value || "").trim());
  ok(res, [
    { key: "DATABASE_URL", name: "Database (PostgreSQL)", ready: has(env.databaseUrl) },
    {
      key: "RESEND_API_KEY / SMTP",
      name: "Email",
      ready: has(env.mail.resendApiKey) || has(process.env.SMTP_USER),
    },
    { key: "SMS_API_KEY", name: "SMS", ready: has(env.sms.apiKey) },
    {
      key: "SSLCOMMERZ_STORE_ID",
      name: "Card payments (SSLCommerz)",
      ready: env.payments.sslcommerz.configured,
    },
    { key: "BKASH_NUMBER", name: "bKash manual payment", ready: has(env.payments.bkash.number) },
    { key: "NAGAD_NUMBER", name: "Nagad manual payment", ready: has(env.payments.nagad.number) },
    {
      key: "CLOUDINARY_CLOUD_NAME",
      name: "Image uploads (ImageKit)",
      ready: has(process.env.CLOUDINARY_CLOUD_NAME),
    },
    { key: "OPENROUTER_API_KEY", name: "AI assistant", ready: has(process.env.OPENROUTER_API_KEY) },
    { key: "SENTRY_DSN", name: "Error monitoring", ready: has(env.sentryDsn) },
    {
      key: "STEADFAST_API_KEY",
      name: "Courier (Steadfast)",
      ready: has(env.courier.apiKey) && has(env.courier.secretKey),
    },
  ]);
};

module.exports = {
  listPromotions,
  createPromotion,
  updatePromotion,
  removePromotion,
  listCollections,
  createCollection,
  updateCollection,
  removeCollection,
  listBundles,
  createBundle,
  updateBundle,
  removeBundle,
  listReviews,
  moderateReview,
  listRegistries,
  abandonedCarts,
  runAbandonedCarts,
  providerStatus,
};
