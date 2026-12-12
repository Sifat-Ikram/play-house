const crypto = require("crypto");
const env = require("../config/env");

// Test card gateway for local development and tests. It never contacts a real
// gateway and it is never active in production. Card payments switch to the
// real SSLCommerz sandbox as soon as store credentials are set.
//
// The session travels inside the URL, signed with a server secret. Nothing is
// kept in memory, so the redirect still works when the app runs as short-lived
// serverless functions.
const SESSION_TTL_MS = 30 * 60 * 1000;

const isConfigured = () => env.payments.mock;

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const secret = () =>
  env.payments.mockSecret || env.jwt.accessSecret || "play-house-mock-gateway";

const sign = (value) =>
  crypto.createHmac("sha256", secret()).update(String(value)).digest("hex");

const safeEqual = (left, right) => {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const encode = (payload) =>
  Buffer.from(JSON.stringify(payload)).toString("base64url");

const decode = (value) => {
  try {
    return JSON.parse(Buffer.from(String(value), "base64url").toString("utf8"));
  } catch (error) {
    return null;
  }
};

const createSession = async ({ order, gatewayTxnId, callbackBase }) => {
  if (!isConfigured()) throw bad("The mock card gateway is disabled", 503);

  const payload = encode({
    t: gatewayTxnId,
    o: Number(order.id),
    a: Number(order.total),
    i: Date.now(),
  });

  const base = String(callbackBase || "").replace(/\/sslcommerz\/?$/, "/mock");
  const query = new URLSearchParams({
    tran_id: gatewayTxnId,
    p: payload,
    sig: sign(payload),
  });
  return `${base}/checkout?${query.toString()}`;
};

// Verified session from the checkout page, or null when the URL was edited,
// expired, or never came from this server.
const readSession = ({ tran_id, p, sig } = {}) => {
  const tranId = String(tran_id || "").trim();
  const payload = String(p || "");
  const signature = String(sig || "");
  if (!tranId || !payload || !signature) return null;
  if (!safeEqual(sign(payload), signature)) return null;

  const data = decode(payload);
  if (!data || data.t !== tranId) return null;
  if (!Number.isFinite(data.i) || Date.now() - data.i > SESSION_TTL_MS) {
    return null;
  }

  return { tranId, orderId: data.o, amount: data.a };
};

// Only the approve route can build a valid id. The signature is checked again
// by the validator, so a browser cannot mark an order paid by itself.
const valIdFor = (tranId) => `MOCK.${tranId}.${sign(`approve|${tranId}`)}`;

// Same shape as the SSLCommerz validator. A real gateway response never
// reaches this function.
const validate = async (valId) => {
  const match = /^MOCK\.(.+)\.([0-9a-f]{64})$/.exec(String(valId || ""));
  const approved =
    !!match && safeEqual(sign(`approve|${match[1]}`), match[2]);

  return {
    status: approved ? "VALID" : "INVALID",
    tran_id: match ? match[1] : "",
    amount: null,
    mock: true,
  };
};

module.exports = {
  SESSION_TTL_MS,
  isConfigured,
  createSession,
  readSession,
  valIdFor,
  validate,
};
