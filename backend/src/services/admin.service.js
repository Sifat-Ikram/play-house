const adminModel = require("../models/admin.model");
const { notifyBackInStock } = require("./stockNotify.service");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const validateInventory = (d, isCreate) => {
  if (isCreate && !d.product_id) throw bad("product_id is required");

  if (
    d.selling_price === undefined ||
    d.selling_price === "" ||
    Number(d.selling_price) < 0
  ) {
    throw bad("A valid selling price is required");
  }

  if (Number(d.stock_quantity || 0) < 0) throw bad("Stock cannot be negative");

  const hasPrice = d.wholesale_price !== "" && d.wholesale_price != null;
  const hasQty = d.min_wholesale_qty !== "" && d.min_wholesale_qty != null;
  if (hasPrice !== hasQty) {
    throw bad(
      "Wholesale price and minimum wholesale quantity must be filled together",
    );
  }
};

const getStats = () => adminModel.getStats();
const listUsers = () => adminModel.listUsers();
const listProducts = (q) => adminModel.listProducts(q?.trim() || null);

const getProduct = async (id) => {
  const product = await adminModel.getProductById(id);
  if (!product) throw bad("Product not found", 404);
  return product;
};

const setFeatured = async (id, featured) => {
  if (typeof featured !== "boolean")
    throw bad("featured must be true or false");
  await getProduct(id);
  return adminModel.setProductFeatured(id, featured);
};

const createInventory = async (data) => {
  validateInventory(data, true);
  return adminModel.createInventory(data);
};

const updateInventory = async (id, data) => {
  validateInventory(data, false);
  const before = await adminModel.getInventoryStock(id);
  const updated = await adminModel.updateInventory(id, data);
  if (!updated) throw bad("Inventory not found", 404);

  if (before !== null && before <= 0 && Number(updated.stock_quantity) > 0) {
    try {
      await notifyBackInStock(id);
    } catch (e) {
      console.error("Back-in-stock notify failed:", e.message);
    }
  }
  return updated;
};

const deleteInventory = async (id) => {
  const deleted = await adminModel.deleteInventory(id);
  if (!deleted) throw bad("Inventory not found", 404);
  return deleted;
};

const updateUserRole = async (id, role, actorId) => {
  if (Number(id) === Number(actorId))
    throw bad("You cannot change your own role");
  const user = await adminModel.updateUserRole(id, role);
  if (!user) throw bad("User not found", 404);
  return user;
};

const getCustomerProfile = async (id) => {
  const profile = await adminModel.getCustomerProfile(id);
  if (!profile) throw bad("Customer not found", 404);
  return profile;
};

const updateUserPermissions = async (id, permissions, actorId) => {
  if (Number(id) === Number(actorId))
    throw bad("You cannot change your own permissions");
  if (permissions !== null && permissions !== undefined && !Array.isArray(permissions))
    throw bad("permissions must be a list or empty");

  const { ALL_PERMISSIONS } = require("../middleware/admin.middleware");
  const list = permissions || [];
  const clean = list.filter((p) => ALL_PERMISSIONS.includes(p));
  if (clean.length !== list.length) throw bad("Unknown permission name");

  const user = await adminModel.updateUserPermissions(
    id,
    clean.length ? clean : null,
  );
  if (!user) throw bad("User not found", 404);
  return user;
};

module.exports = {
  getStats,
  listUsers,
  listProducts,
  getProduct,
  setFeatured,
  createInventory,
  updateInventory,
  deleteInventory,
  updateUserRole,
  getCustomerProfile,
  updateUserPermissions,
};
