const courierModel = require("../models/courier.model");
const adminOrderModel = require("../models/adminOrder.model");
const steadfast = require("./steadfast.service");
const notifications = require("./notification.service");
const {
  isCourierConfigured,
  ORDER_STATUS_BY_COURIER,
} = require("../constants/courier");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const dispatch = async (orderId) => {
  if (!isCourierConfigured())
    throw bad("Courier is not configured. Add the Steadfast keys first.", 503);

  const order = await courierModel.getOrderForDispatch(orderId);
  if (!order) throw bad("Order not found", 404);
  if (order.courier_consignment_id)
    throw bad("This order already has a courier parcel");
  if (order.status === "cancelled")
    throw bad("A cancelled order cannot be sent to the courier");

  const parcel = await steadfast.createParcel({
    invoice: `PH-${order.id}`,
    order,
  });

  const shipment = await courierModel.saveShipment(orderId, {
    provider: "steadfast",
    ...parcel,
  });

  // Sending a parcel means the order left the shop. Stock was already reserved
  // at checkout, so only the status and timeline change here.
  let updatedOrder = null;
  if (["pending", "confirmed"].includes(order.status)) {
    updatedOrder = await adminOrderModel.updateOrderStatus(orderId, "shipped");
    if (updatedOrder) notifications.notifyOrderStatus(updatedOrder);
  }

  return { shipment, order: updatedOrder };
};

const sync = async (orderId) => {
  if (!isCourierConfigured())
    throw bad("Courier is not configured. Add the Steadfast keys first.", 503);

  const order = await courierModel.getOrderForDispatch(orderId);
  if (!order) throw bad("Order not found", 404);
  if (!order.courier_consignment_id)
    throw bad("This order has not been sent to the courier yet");

  const status = await steadfast.fetchStatus({
    consignmentId: order.courier_consignment_id,
  });

  const shipment = await courierModel.updateCourierStatus(orderId, status);

  const nextOrderStatus = ORDER_STATUS_BY_COURIER[status];
  let updatedOrder = null;
  if (nextOrderStatus && nextOrderStatus !== order.status) {
    updatedOrder = await adminOrderModel.updateOrderStatus(
      orderId,
      nextOrderStatus,
    );
    if (updatedOrder) notifications.notifyOrderStatus(updatedOrder);
  }

  return { shipment, order: updatedOrder };
};

const status = () => ({
  configured: isCourierConfigured(),
  provider: isCourierConfigured() ? "steadfast" : null,
});

module.exports = { dispatch, sync, status };
