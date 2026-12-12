const userModel = require("../models/user.model");
const orderModel = require("../models/order.model");
const addressModel = require("../models/address.model");

const getProfile = async (userId) => {
  const user = await userModel.getUserById(userId);

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  return user;
};

// One request powers the whole customer dashboard: profile, order stats,
// recent orders and saved addresses.
const getDashboard = async (userId) => {
  const [profile, stats, orders, addresses] = await Promise.all([
    getProfile(userId),
    orderModel.getOrderSummary(userId),
    orderModel.getOrdersByUserId(userId),
    addressModel.list(userId),
  ]);

  return {
    profile,
    stats: {
      total_orders: Number(stats.total_orders) || 0,
      active_orders: Number(stats.active_orders) || 0,
      delivered_orders: Number(stats.delivered_orders) || 0,
      total_spent: Number(stats.total_spent) || 0,
    },
    recent_orders: orders.slice(0, 5),
    addresses,
  };
};

const updateProfile = async (userId, data) => {
  const allowedFields = ["name", "phone_number", "addresses"];
  const updateData = {};

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      updateData[field] = data[field];
    }
  }

  if (Object.keys(updateData).length === 0) {
    const error = new Error("No valid fields to update");
    error.statusCode = 400;
    throw error;
  }

  const updated = await userModel.updateUser(userId, updateData);

  if (!updated) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  return updated;
};

const deleteProfile = async (userId) => {
  const deleted = await userModel.deleteUser(userId);

  if (!deleted) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  return deleted;
};

module.exports = {
  getProfile,
  getDashboard,
  updateProfile,
  deleteProfile,
};
