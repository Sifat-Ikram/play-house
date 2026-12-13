const orderService = require("../services/order.service");

const placeOrder = async (req, res) => {
  try {
    // Identity always comes from the verified access token, never the body.
    const order = await orderService.placeOrder(req.body, req.user);
    return res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: order,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await orderService.fetchOrderById(id);
    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

const getMyOrders = async (req, res) => {
  try {
    const orders = await orderService.fetchOrdersByUserId(req.user.id);
    return res.status(200).json({ success: true, data: orders });
  } catch (error) {
    return res
      .status(error.statusCode || 500)
      .json({ success: false, message: error.message });
  }
};

const reorder = async (req, res) => {
  try {
    const data = await orderService.reorder(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      message: "Items added to your cart",
      data,
    });
  } catch (error) {
    return res
      .status(error.statusCode || 500)
      .json({ success: false, message: error.message });
  }
};

const cancelMyOrder = async (req, res) => {
  try {
    const order = await orderService.cancelMyOrder(
      req.user.id,
      req.params.id,
    );
    return res.status(200).json({
      success: true,
      message: "Order cancelled",
      data: order,
    });
  } catch (error) {
    return res
      .status(error.statusCode || 500)
      .json({ success: false, message: error.message });
  }
};

module.exports = {
  placeOrder,
  getOrderById,
  getMyOrders,
  reorder,
  cancelMyOrder,
};
