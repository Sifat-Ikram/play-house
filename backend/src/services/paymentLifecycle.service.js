const env = require("../config/env");
const model = require("../models/paymentLifecycle.model");
const notifications = require("./notification.service");

// Runs on a timer in server.js, from the admin panel, and from
// `npm run payments:expire`. It is safe to call at any time.
const expireStaleOrders = async ({ limit = 25 } = {}) => {
  if (!env.payments.expiryEnabled) return { expired: 0, orders: [] };

  const orders = await model.expireStaleOrders({ limit });

  // Fire-and-forget: the customer is told that the order was cancelled.
  orders.forEach((order) => notifications.notifyOrderStatus(order));

  return {
    expired: orders.length,
    orders: orders.map((order) => ({
      id: order.id,
      payment_method: order.payment_method,
      total: order.total,
    })),
  };
};

const listAwaitingPayment = () => model.listAwaitingPayment();

module.exports = { expireStaleOrders, listAwaitingPayment };
