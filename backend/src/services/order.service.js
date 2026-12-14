const orderModel = require("../models/order.model");
const { isAvailablePaymentMethod } = require("../constants/payment");
const notifications = require("./notification.service");

const REQUIRED_FIELDS = ["name", "phone", "shipping_address", "city"];

const badRequest = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const placeOrder = async (data, user = null) => {
  const userId = user?.id ?? null;

  for (const field of REQUIRED_FIELDS) {
    if (!String(data[field] || "").trim()) {
      throw badRequest(`${field} is required`);
    }
  }

  // Buy Now sends one item and never uses the cart. A cart order needs a token
  // for guests; signed-in carts are keyed by user.
  const items = Array.isArray(data.items) ? data.items : null;
  if (items) {
    if (items.length === 0) throw badRequest("Choose at least one item");
    for (const item of items) {
      const inventoryId = Number(item.inventory_id);
      const quantity = Number(item.quantity);
      if (!Number.isInteger(inventoryId) || inventoryId <= 0) {
        throw badRequest("A valid item is required");
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        throw badRequest("Quantity must be at least 1");
      }
    }
  } else if (!userId && !data.cart_token) {
    throw badRequest("cart_token is required");
  }

  const giftMessage = String(data.gift_message || "").trim();
  if (giftMessage.length > 500) throw badRequest("Gift message is too long");

  const email = String(data.email || user?.email || "").trim();
  if (!email) {
    throw badRequest("email is required for order confirmation");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw badRequest("Please provide a valid email address");
  }

  const phone = String(data.phone).replace(/[\s-]/g, "");
  if (!/^(\+?88)?01[3-9]\d{8}$/.test(phone)) {
    throw badRequest("Please provide a valid Bangladeshi mobile number");
  }

  const paymentMethod = data.payment_method ?? "cod";
  if (!isAvailablePaymentMethod(paymentMethod)) {
    throw badRequest("This payment method is not available yet");
  }

  const order = await orderModel.createOrder(
    {
      cart_token: items ? null : data.cart_token,
      items,
      name: String(data.name).trim(),
      email,
      phone,
      shipping_address: String(data.shipping_address).trim(),
      city: String(data.city).trim(),
      payment_method: paymentMethod,
      coupon_code: data.coupon_code ? String(data.coupon_code).trim() : null,
      loyalty_points: Number(data.loyalty_points) || 0,
      gift_wrap: data.gift_wrap === true,
      gift_message: giftMessage,
    },
    { userId },
  );

  // Fire-and-forget: a mail outage must not fail a placed order.
  notifications.notifyOrderPlaced(order);

  return order;
};

const fetchOrderById = async (id) => {
  const order = await orderModel.getOrderById(id);

  if (!order) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  return order;
};

const fetchOrdersByUserId = async (userId) => {
  return await orderModel.getOrdersByUserId(userId);
};

const reorder = async (userId, orderId) =>
  orderModel.reorder(userId, orderId);

// The customer cancels their own unpaid order. The email is fire-and-forget,
// so a mail outage never blocks the cancellation.
const cancelMyOrder = async (userId, orderId) => {
  const order = await orderModel.cancelMyOrder(userId, orderId);
  notifications.notifyOrderStatus(order);
  return order;
};

module.exports = {
  placeOrder,
  fetchOrderById,
  fetchOrdersByUserId,
  reorder,
  cancelMyOrder,
};
