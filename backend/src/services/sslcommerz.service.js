const axios = require("axios");
const env = require("../config/env");

const gatewayBase = () =>
  env.payments.sslcommerz.sandbox
    ? "https://sandbox.sslcommerz.com"
    : "https://securepay.sslcommerz.com";

const isConfigured = () =>
  !!(env.payments.sslcommerz.storeId && env.payments.sslcommerz.storePassword);

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Creates a hosted checkout session. Card data never touches this server.
const createSession = async ({ order, gatewayTxnId, callbackBase }) => {
  if (!isConfigured()) throw bad("Card payments are not available yet", 503);

  const { storeId, storePassword } = env.payments.sslcommerz;

  const body = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePassword,
    total_amount: Number(order.total).toFixed(2),
    currency: "BDT",
    tran_id: gatewayTxnId,
    success_url: `${callbackBase}/success`,
    fail_url: `${callbackBase}/fail`,
    cancel_url: `${callbackBase}/cancel`,
    ipn_url: `${callbackBase}/ipn`,
    cus_name: order.name || "Play House customer",
    cus_email: order.email || "",
    cus_add1: order.shipping_address || "Dhaka",
    cus_city: order.city || "Dhaka",
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    cus_phone: order.phone || "",
    shipping_method: "Courier",
    num_of_item: 1,
    product_name: `Play House order #${order.id}`,
    product_category: "Toys",
    product_profile: "general",
    ship_name: order.name || "Play House customer",
    ship_add1: order.shipping_address || "Dhaka",
    ship_city: order.city || "Dhaka",
    ship_postcode: "1000",
    ship_country: "Bangladesh",
  });

  const { data } = await axios.post(
    `${gatewayBase()}/gwprocess/v4/api.php`,
    body.toString(),
    {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 20000,
    },
  );

  if (!data || data.status !== "SUCCESS" || !data.GatewayPageURL) {
    throw bad(
      `SSLCommerz could not start the payment: ${data?.failedreason || "unknown error"}`,
      502,
    );
  }

  return data.GatewayPageURL;
};

// Server-side validation of the payment before trusting the redirect.
const validate = async (valId) => {
  if (!isConfigured()) throw bad("Card payments are not available yet", 503);
  if (!valId) throw bad("Missing gateway validation id", 400);

  const { storeId, storePassword } = env.payments.sslcommerz;

  const { data } = await axios.get(
    `${gatewayBase()}/validator/api/validationserverAPI.php`,
    {
      params: {
        val_id: valId,
        store_id: storeId,
        store_passwd: storePassword,
        format: "json",
      },
      timeout: 20000,
    },
  );

  return data;
};

module.exports = { isConfigured, createSession, validate };
