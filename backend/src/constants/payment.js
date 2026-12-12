// Payment methods are declared once and mirrored by the API, the storefront and
// the admin panel. A method only becomes orderable once its flow is configured:
// bKash/Nagad need a receiving number, cards need SSLCommerz credentials.

const env = require("../config/env");

const PAYMENT_METHODS = {
  cod: { id: "cod", labelEn: "Cash on Delivery", labelBn: "ক্যাশ অন ডেলিভারি" },
  bkash: { id: "bkash", labelEn: "bKash", labelBn: "বিকাশ" },
  nagad: { id: "nagad", labelEn: "Nagad", labelBn: "নগদ" },
  card: { id: "card", labelEn: "Card", labelBn: "কার্ড" },
};

const MANUAL_METHODS = ["bkash", "nagad"];

// In development (and tests) a receiving number may be missing. Fall back to a
// clearly-labelled demo number so the manual payment flow stays exercisable,
// mirroring the mock card gateway. In production the method stays hidden until
// a real number is configured.
const DEMO_MANUAL_NUMBER = "01700000000";

const manualAccount = (method) => {
  if (method === "bkash") {
    const number = env.payments.bkash.number || (env.isProduction ? "" : DEMO_MANUAL_NUMBER);
    if (!number) return null;
    return {
      number,
      accountType: env.payments.bkash.accountType,
      demo: !env.payments.bkash.number && !env.isProduction,
    };
  }
  if (method === "nagad") {
    const number = env.payments.nagad.number || (env.isProduction ? "" : DEMO_MANUAL_NUMBER);
    if (!number) return null;
    return {
      number,
      accountType: env.payments.nagad.accountType,
      demo: !env.payments.nagad.number && !env.isProduction,
    };
  }
  return null;
};

const cardConfigured = () =>
  env.payments.sslcommerz.configured || env.payments.mock;

const isManualMethod = (method) => MANUAL_METHODS.includes(method);

// Every method that needs money before the order is confirmed gets a deadline.
// Cash on delivery has no deadline because it is paid at the door.
const PAYMENT_WINDOW_MINUTES = {
  card: env.payments.cardWindowMinutes,
  bkash: env.payments.manualWindowHours * 60,
  nagad: env.payments.manualWindowHours * 60,
};

const paymentWindowMinutes = (method) =>
  PAYMENT_WINDOW_MINUTES[method] ?? null;

const isMethodConfigured = (id) => {
  if (id === "cod") return true;
  if (isManualMethod(id)) {
    // In non-production the demo fallback makes the method usable for testing.
    if (!env.isProduction) return true;
    return !!manualAccount(id)?.number;
  }
  if (id === "card") return cardConfigured();
  return false;
};

const AVAILABLE_PAYMENT_METHODS = Object.keys(PAYMENT_METHODS).filter(
  isMethodConfigured,
);

const PAYMENT_STATUSES = [
  "unpaid",
  "pending",
  "pending_verification",
  "paid",
  "failed",
  "cancelled",
  "refunded",
];

const isAvailablePaymentMethod = (method) =>
  AVAILABLE_PAYMENT_METHODS.includes(method);

const availablePaymentMethods = () => AVAILABLE_PAYMENT_METHODS.map((id) => id);

// The storefront needs the receiving number and instructions, not just a label.
const paymentMethodDetails = () =>
  AVAILABLE_PAYMENT_METHODS.map((id) => {
    const method = PAYMENT_METHODS[id];
    const detail = {
      id,
      label: { en: method.labelEn, bn: method.labelBn },
    };

    if (isManualMethod(id)) {
      const account = manualAccount(id);
      detail.manual = true;
      detail.account_number = account.number;
      detail.account_type = account.accountType;
      detail.demo = !!account.demo;
      detail.instructions = {
        en: `Send the exact amount using ${method.labelEn} (${account.accountType}) to ${account.number}, then enter the TrxID below.`,
        bn: `সঠিক পরিমাণ ${method.labelBn}-এ (${account.accountType}) ${account.number} নম্বরে পাঠিয়ে নিচে TrxID দিন।`,
      };
    }

    if (id === "card") {
      detail.manual = false;
      detail.gateway = env.payments.mock ? "mock" : "sslcommerz";
      detail.test_mode = env.payments.mock;
    }

    detail.pay_before_minutes = paymentWindowMinutes(id);

    return detail;
  });

module.exports = {
  PAYMENT_METHODS,
  AVAILABLE_PAYMENT_METHODS,
  PAYMENT_STATUSES,
  MANUAL_METHODS,
  isManualMethod,
  isAvailablePaymentMethod,
  paymentWindowMinutes,
  isMethodConfigured,
  manualAccount,
  availablePaymentMethods,
  paymentMethodDetails,
};
