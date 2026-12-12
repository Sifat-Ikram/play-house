// Courier availability is driven by env only. With no keys the whole courier
// feature stays hidden in the admin panel and the storefront.
const env = require("../config/env");

const isCourierConfigured = () =>
  !!(env.courier.apiKey && env.courier.secretKey);

const COURIER_STATUS_LABELS = {
  in_review: "In review",
  pending: "Pending pickup",
  hold: "On hold",
  delivered: "Delivered",
  partial_delivered: "Partially delivered",
  cancelled: "Cancelled",
  unknown: "Unknown",
};

const courierStatusLabel = (status) =>
  COURIER_STATUS_LABELS[status] ||
  String(status || "—")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

// Only a final outcome changes the shop order. Everything else is display-only,
// so a courier typo never releases stock or closes an order.
const ORDER_STATUS_BY_COURIER = {
  delivered: "delivered",
  cancelled: "cancelled",
};

module.exports = {
  isCourierConfigured,
  courierStatusLabel,
  ORDER_STATUS_BY_COURIER,
};
