const env = require("../config/env");
const paymentModel = require("../models/payment.model");
const sslcommerz = require("./sslcommerz.service");
const mockPayment = require("./mockPayment.service");
const notifications = require("./notification.service");
const {
  isManualMethod,
  isAvailablePaymentMethod,
} = require("../constants/payment");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizePhone = (value) => String(value || "").replace(/[\s-]/g, "");
const isBdPhone = (value) => /^(\+?88)?01[3-9]\d{8}$/.test(value);

const parseOrderId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw bad("A valid order is required");
  }
  return id;
};

const redirectUrl = (orderId, outcome) => {
  const base = env.storefrontUrl.replace(/\/$/, "");
  const params = new URLSearchParams({ payment: outcome || "unknown" });
  if (orderId) params.set("order", String(orderId));
  return `${base}/track?${params.toString()}`;
};

const submitManualPayment = async (data, user = null) => {
  const method = String(data.method || "").trim().toLowerCase();
  if (!isManualMethod(method)) {
    throw bad("Choose bKash or Nagad for a manual payment");
  }
  if (!isAvailablePaymentMethod(method)) {
    throw bad(`${method} payments are not available yet`);
  }

  const orderId = parseOrderId(data.order_id);

  const senderNumber = normalizePhone(data.sender_number);
  if (!isBdPhone(senderNumber)) {
    throw bad("Enter the bKash/Nagad number you paid from");
  }

  const transactionId = String(data.transaction_id || "")
    .trim()
    .toUpperCase()
    .replace(/\s/g, "");
  if (!/^[A-Z0-9]{6,30}$/.test(transactionId)) {
    throw bad("Enter the transaction ID shown in your bKash/Nagad message");
  }

  const result = await paymentModel.submitManualPayment({
    orderId,
    method,
    senderNumber,
    transactionId,
    userId: user?.id ?? null,
    phone: normalizePhone(data.phone),
  });

  notifications.notifyPaymentSubmitted(result.order, result.transaction);
  return result;
};

// Real SSLCommerz when credentials exist, otherwise the local mock gateway
// (outside production only). Both expose isConfigured/createSession/validate.
const cardGateway = () => (env.payments.mock ? mockPayment : sslcommerz);

const startCardPayment = async (data, user, callbackBase) => {
  const gateway = cardGateway();

  if (!gateway.isConfigured()) {
    throw bad(
      "Card payments are not available yet. Add SSLCommerz store credentials or enable the mock gateway.",
      503,
    );
  }

  const orderId = parseOrderId(data.order_id);
  const order = await paymentModel.getOrderForAccess(orderId, {
    userId: user?.id ?? null,
    phone: normalizePhone(data.phone),
  });

  if (order.payment_method !== "card") {
    throw bad("This order does not use card payment");
  }
  if (["paid", "refunded"].includes(order.payment_status)) {
    throw bad("This order is already paid");
  }
  if (order.status === "cancelled") {
    throw bad(
      "This order was cancelled. Please place a new order to pay again.",
      409,
    );
  }
  if (
    order.payment_due_at &&
    new Date(order.payment_due_at).getTime() < Date.now()
  ) {
    throw bad(
      "The payment window for this order has passed. Please place a new order.",
      409,
    );
  }

  const gatewayTxnId = `PH${order.id}T${Date.now().toString(36).toUpperCase()}`
    .slice(0, 30)
    .toUpperCase();

  const gatewayUrl = await gateway.createSession({
    order,
    gatewayTxnId,
    callbackBase,
  });

  await paymentModel.beginCardPayment({ order, gatewayTxnId });

  return {
    order_id: order.id,
    gateway_url: gatewayUrl,
    transaction_ref: gatewayTxnId,
    gateway: env.payments.mock ? "mock" : "sslcommerz",
  };
};

// Handles the browser redirect and the IPN. Idempotent in the model.
const handleGatewayCallback = async (outcome, payload = {}) => {
  const gatewayTxnId = String(payload.tran_id || "").trim();
  if (!gatewayTxnId) return { redirect: redirectUrl(null, "failed") };

  try {
    if (outcome === "success") {
      let validation = null;
      try {
        validation = await cardGateway().validate(payload.val_id);
      } catch (error) {
        console.error("[sslcommerz:validate]", error.message);
      }

      const paid =
        !!validation &&
        ["VALID", "VALIDATED"].includes(
          String(validation.status || "").toUpperCase(),
        );

      const result = await paymentModel.settleCardPayment({
        gatewayTxnId,
        paid,
        status: paid ? "paid" : "failed",
        valId: payload.val_id || null,
        raw: validation || payload,
      });

      if (result.transaction.status === "paid") {
        notifications.notifyPaymentVerified(result.order, {
          approved: true,
          amount: result.transaction.amount,
          note: "Card payment confirmed by SSLCommerz",
        });
      }

      return {
        redirect: redirectUrl(result.order.id, result.transaction.status),
      };
    }

    const result = await paymentModel.settleCardPayment({
      gatewayTxnId,
      paid: false,
      status: outcome === "cancel" ? "cancelled" : "failed",
      raw: payload,
    });

    return { redirect: redirectUrl(result.order.id, result.transaction.status) };
  } catch (error) {
    console.error("[sslcommerz:callback]", error.message);
    return { redirect: redirectUrl(null, "failed") };
  }
};

const verifyPayment = async ({ transactionId, approved, note }, adminId) => {
  const result = await paymentModel.verifyManualPayment({
    transactionId,
    approved: !!approved,
    note,
    adminId,
  });

  notifications.notifyPaymentVerified(result.order, {
    approved: !!approved,
    note,
    amount: result.transaction.amount,
  });

  // A rejected TrxID cancels the order, so send the cancelled-order mail too.
  if (!approved && result.order?.status === "cancelled") {
    notifications.notifyOrderStatus(result.order);
  }

  return result;
};

const createRefund = async ({ orderId, amount, note }, adminId) => {
  const result = await paymentModel.createRefund({
    orderId,
    amount,
    note,
    adminId,
  });

  notifications.notifyRefund(result.order, result.refund);
  return result;
};

module.exports = {
  submitManualPayment,
  startCardPayment,
  handleGatewayCallback,
  verifyPayment,
  createRefund,
  redirectUrl,
};
