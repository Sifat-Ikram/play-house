const axios = require("axios");
const env = require("../config/env");
const { isCourierConfigured } = require("../constants/courier");

const httpError = (message, statusCode = 502) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const client = () =>
  axios.create({
    baseURL: env.courier.baseUrl,
    timeout: 15000,
    headers: {
      "Api-Key": env.courier.apiKey,
      "Secret-Key": env.courier.secretKey,
      "Content-Type": "application/json",
    },
  });

const readApiError = (error) => {
  const data = error.response?.data;
  if (typeof data === "string" && data.trim()) return data.trim();
  if (data?.message) return data.message;
  if (data?.errors) {
    const first = Object.values(data.errors)[0];
    return Array.isArray(first) ? first[0] : String(first);
  }
  return error.message || "Courier request failed";
};

const run = async (request) => {
  if (!isCourierConfigured())
    throw httpError("Courier is not configured yet", 503);

  try {
    return (await request()).data;
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403)
      throw httpError("Courier rejected the API keys", 502);
    throw httpError(readApiError(error));
  }
};

const normalizePhone = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  const local = digits.replace(/^88/, "");
  return local.slice(-11);
};

const createParcel = async ({ invoice, order }) => {
  const phone = normalizePhone(order.phone);
  if (!/^01[3-9]\d{8}$/.test(phone))
    throw httpError("Order phone is not a valid 11-digit number", 400);

  const address = `${order.shipping_address}, ${order.city}`.slice(0, 250);
  const codAmount =
    order.payment_status === "paid" ? 0 : Number(order.total) || 0;

  const json = await run(() =>
    client().post("/create_order", {
      invoice,
      recipient_name: String(order.name || "").slice(0, 100),
      recipient_phone: phone,
      recipient_address: address,
      recipient_email: order.email || undefined,
      cod_amount: codAmount,
      note: `Play House order #${order.id}`,
    }),
  );

  const consignment = json?.consignment || json?.data || json;
  if (!consignment?.consignment_id)
    throw httpError(json?.message || "Courier did not return a consignment id");

  return {
    consignmentId: String(consignment.consignment_id),
    trackingCode: consignment.tracking_code || null,
    status: consignment.status || "in_review",
    note: json?.message || null,
  };
};

const fetchStatus = async ({ consignmentId, trackingCode }) => {
  const json = consignmentId
    ? await run(() =>
        client().get(`/status_by_cid/${encodeURIComponent(consignmentId)}`),
      )
    : await run(() =>
        client().get(
          `/status_by_trackingcode/${encodeURIComponent(trackingCode)}`,
        ),
      );

  const status =
    json?.delivery_status || json?.data?.delivery_status || json?.status;
  if (!status || typeof status !== "string")
    throw httpError(json?.message || "Courier did not return a status");

  return status;
};

module.exports = { createParcel, fetchStatus, normalizePhone };
