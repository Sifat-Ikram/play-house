require("dotenv").config();

const toBool = (value, fallback = false) => {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
};

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toInt = (value, fallback) => Math.trunc(toNumber(value, fallback));

const list = (value, fallback = []) => {
  const raw = value === undefined || value === "" ? fallback.join(",") : value;
  return String(raw)
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
};

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

// ACCESS/REFRESH secrets were introduced later than JWT_SECRET. Fall back to
// JWT_SECRET so existing deployments keep working instead of failing silently.
const accessSecret =
  process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || "";
const refreshSecret =
  process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || "";

const vatRate = Math.min(Math.max(toNumber(process.env.VAT_RATE, 0), 0), 100);

const sslcommerzStoreId = process.env.SSLCOMMERZ_STORE_ID || "";
const sslcommerzStorePassword = process.env.SSLCOMMERZ_STORE_PASSWORD || "";
const cardGatewayConfigured = !!(sslcommerzStoreId && sslcommerzStorePassword);

// The mock card gateway never runs in production. Outside production it is used
// when no gateway credentials exist, so the card flow is still testable, unless
// PAYMENT_MOCK_MODE is set explicitly (true forces it, false disables it).
const mockSetting = process.env.PAYMENT_MOCK_MODE;
const mockSettingGiven =
  mockSetting !== undefined && String(mockSetting).trim() !== "";
const mockWanted = mockSettingGiven
  ? toBool(mockSetting, false)
  : !cardGatewayConfigured;
const paymentMockMode = !isProduction && mockWanted;

const env = {
  nodeEnv,
  isProduction,
  port: toInt(process.env.PORT, 5000),

  databaseUrl: process.env.DATABASE_URL,
  dbPoolMax: toInt(process.env.DB_POOL_MAX, 5),

  // Kept for backwards compatibility with older modules.
  jwtSecret: accessSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",

  jwt: {
    accessSecret,
    refreshSecret,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
    refreshExpiresMs:
      toInt(process.env.JWT_REFRESH_EXPIRES_DAYS, 30) * 24 * 60 * 60 * 1000,
  },

  corsOrigins: list(process.env.CORS_ORIGINS, [
    "http://localhost:3000",
    "https://play-house-phi.vercel.app",
  ]),
  storefrontUrl: process.env.STOREFRONT_URL || "http://localhost:3000",

  // VAT is a percentage (0-100) applied to the order subtotal and snapshotted
  // per order, so historical invoices never change when the rate does.
  vatRate,

  payments: {
    bkash: {
      number: process.env.BKASH_NUMBER || "",
      accountType: (process.env.BKASH_ACCOUNT_TYPE || "personal").toLowerCase(),
    },
    nagad: {
      number: process.env.NAGAD_NUMBER || "",
      accountType: (process.env.NAGAD_ACCOUNT_TYPE || "personal").toLowerCase(),
    },
    sslcommerz: {
      storeId: sslcommerzStoreId,
      storePassword: sslcommerzStorePassword,
      sandbox: toBool(process.env.SSLCOMMERZ_SANDBOX, true),
      configured: cardGatewayConfigured,
    },
    // Built-in test gateway. See mockPayment.service.js.
    mock: paymentMockMode,
    mockSecret: process.env.MOCK_PAYMENT_SECRET || accessSecret,

    // How long an unpaid order is held before the stock is released.
    cardWindowMinutes: Math.max(
      1,
      toInt(process.env.PAYMENT_CARD_WINDOW_MINUTES, 30),
    ),
    manualWindowHours: Math.max(
      1,
      toInt(process.env.PAYMENT_MANUAL_WINDOW_HOURS, 24),
    ),
    expiryEnabled: toBool(process.env.PAYMENT_EXPIRY_ENABLED, true),
  },

  mail: {
    resendApiKey: process.env.RESEND_API_KEY || "",
    from: process.env.MAIL_FROM || "",
    devRedirectTo: process.env.DEV_EMAIL_TO || "",
  },

  sms: {
    provider: process.env.SMS_PROVIDER || "",
    apiKey: process.env.SMS_API_KEY || "",
    senderId: process.env.SMS_SENDER_ID || "",
    apiUrl: process.env.SMS_API_URL || "",
  },

  // Guest order tracking requires a one-time code sent to the order email
  // (or phone when SMS is configured). Set TRACK_OTP_REQUIRED=false to let
  // order number + phone work without a code.
  notifications: {
    trackOtpRequired: toBool(process.env.TRACK_OTP_REQUIRED, true),
    otpTtlMinutes: toInt(process.env.OTP_TTL_MINUTES, 10),
  },

  courier: {
    apiKey: process.env.STEADFAST_API_KEY || "",
    secretKey: process.env.STEADFAST_SECRET_KEY || "",
    baseUrl: process.env.STEADFAST_BASE_URL || "https://portal.packzy.com/api/v1",
  },

  sentryDsn: process.env.SENTRY_DSN || "",
};

const missing = [];
if (!env.databaseUrl) missing.push("DATABASE_URL");
if (!env.jwt.accessSecret) missing.push("JWT_ACCESS_SECRET (or JWT_SECRET)");
if (!env.jwt.refreshSecret) missing.push("JWT_REFRESH_SECRET (or JWT_SECRET)");

if (missing.length > 0) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}

if (paymentMockMode) {
  console.warn(
    "[env] Card payments use the built-in mock gateway. No real money moves. Set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD to use the real sandbox.",
  );
}

if (env.jwt.accessSecret === env.jwt.refreshSecret && isProduction) {
  console.warn(
    "[env] JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are identical. Use two different secrets in production.",
  );
}

module.exports = env;
