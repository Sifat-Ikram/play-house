const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const productRoutes = require("./routes/product.routes");
const inventoryRoutes = require("./routes/inventory.routes");
const inventoryImageRoutes = require("./routes/inventoryImage.routes");

const brandRoutes = require("./routes/brand.routes");
const categoryRoutes = require("./routes/category.routes");
const colorRoutes = require("./routes/color.routes");
const reviewRoutes = require("./routes/reviewRoutes");
const cartRoutes = require("./routes/cart.routes");
const productListingRoutes = require("./routes/productListing.route");
const orderRoutes = require("./routes/order.routes");
const authRoutes = require("./routes/auth.routes");
const profileRoutes = require("./routes/profile.routes");
const aiAssistantRoutes = require("./routes/aiAssistant.routes");
const adminRoutes = require("./routes/admin.routes");
const materialRoutes = require("./routes/material.routes");
const passwordResetRoutes = require("./routes/passwordReset.routes");
const addressRoutes = require("./routes/address.routes");
const stockAlertRoutes = require("./routes/stockAlert.routes");
const contactRoutes = require("./routes/contact.routes");
const storefrontRoutes = require("./routes/storefront.routes");
const platformRoutes = require("./routes/platform.routes");
const paymentRoutes = require("./routes/payment.routes");
const otpRoutes = require("./routes/otp.routes");
const shopRoutes = require("./routes/shop.routes");
const setupRoutes = require("./routes/setup.routes");

const notFoundMiddleware = require("./middleware/notFound.middleware");
const errorMiddleware = require("./middleware/error.middleware");
const { cachePublic } = require("./middleware/cache.middleware");
const { requestLogger } = require("./middleware/requestLogger.middleware");
const { isOriginAllowed } = require("./utils/corsOrigins");
const { rateLimit } = require("./middleware/rateLimit.middleware");
const healthController = require("./controllers/health.controller");
const env = require("./config/env");
const { captureError } = require("./config/sentry");

const app = express();

app.disable("x-powered-by");

app.use(requestLogger);

app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      const error = new Error("Not allowed by CORS");
      error.statusCode = 403;
      return callback(error);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

app.set("trust proxy", 1);

// This service only returns JSON, so a locked-down CSP is safe and protects
// against response-splitting style injection reaching a browser.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        "default-src": ["'none'"],
        "base-uri": ["'none'"],
        "form-action": ["'none'"],
        "frame-ancestors": ["'none'"],
      },
    },
    referrerPolicy: { policy: "no-referrer" },
  }),
);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true }));

// Health endpoints sit before the limiter so monitoring never gets blocked.
app.get("/api/health", healthController.health);
app.get("/api/ready", healthController.ready);

// One generous ceiling for the whole API, on top of the strict limits on
// auth, orders and tracking.
app.use("/api", rateLimit({ name: "global", max: 600, windowMinutes: 15 }));

app.use("/api/brands", cachePublic(120));
app.use("/api/categories", cachePublic(120));
app.use("/api/colors", cachePublic(120));
app.use("/api/storefront", cachePublic(60));
app.get(
  [
    "/api/products/featured",
    "/api/products/new-arrivals",
    "/api/review/top-rated",
  ],
  cachePublic(60),
);

// Routes
app.use("/api/products", productRoutes);

app.use("/api/inventory", inventoryRoutes);

app.use("/api/inventory-images", inventoryImageRoutes);

app.use("/api/brands", brandRoutes);

app.use("/api/categories", categoryRoutes);

app.use("/api/colors", colorRoutes);

app.use("/api/review", reviewRoutes);

app.use("/api/product-listing", productListingRoutes);

app.use("/api/cart", cartRoutes);

app.use("/api/orders", orderRoutes);

app.use("/api/payments", paymentRoutes);

app.use("/api/otp", otpRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/profile", profileRoutes);

app.use("/api/ai-assistant", aiAssistantRoutes);

app.use("/api/admin", adminRoutes);

app.use("/api/materials", materialRoutes);

app.use("/api/auth", passwordResetRoutes);

app.use("/api/addresses", addressRoutes);

app.use("/api/stock-alerts", stockAlertRoutes);

app.use("/api/contact", contactRoutes);

app.use("/api/storefront", storefrontRoutes);

app.use("/api/platform", platformRoutes);

app.use("/api/shop", shopRoutes);

app.use("/api/setup", setupRoutes);

// 404
app.use(notFoundMiddleware);

// Send server errors to Sentry too. The error middleware still hides detail.
app.use((err, req, res, next) => {
  const status = Number(err.statusCode || err.status) || 500;
  if (status >= 500) {
    captureError(err, {
      request_id: req.id,
      method: req.method,
      path: req.originalUrl,
      user_id: req.user?.id || null,
    });
  }
  next(err);
});

// Error handler
app.use(errorMiddleware);

module.exports = app;
