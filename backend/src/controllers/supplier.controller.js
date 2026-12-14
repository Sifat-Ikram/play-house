const model = require("../models/supplier.model");
const { logAudit } = require("../services/audit.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const list = async (req, res) => {
  try {
    ok(res, await model.listSuppliers(req.query.q));
  } catch (e) {
    fail(res, e);
  }
};

const get = async (req, res) => {
  try {
    const row = await model.getSupplier(Number(req.params.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const create = async (req, res) => {
  try {
    const row = await model.createSupplier(req.body || {}, req.user.id);
    await logAudit({
      req,
      action: "supplier.created",
      targetType: "supplier",
      targetId: row.id,
      after: { name: row.name, status: row.status },
    });
    ok(res, row, 201);
  } catch (e) {
    fail(res, e);
  }
};

const update = async (req, res) => {
  try {
    const row = await model.updateSupplier(Number(req.params.id), req.body || {});
    if (!row) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }
    await logAudit({
      req,
      action: "supplier.updated",
      targetType: "supplier",
      targetId: row.id,
      after: { name: row.name, status: row.status },
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const remove = async (req, res) => {
  try {
    const row = await model.removeSupplier(Number(req.params.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }
    await logAudit({
      req,
      action: "supplier.deleted",
      targetType: "supplier",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const linkProduct = async (req, res) => {
  try {
    ok(
      res,
      await model.linkProduct(Number(req.params.id), req.body || {}),
      201,
    );
  } catch (e) {
    fail(res, e);
  }
};

const unlinkProduct = async (req, res) => {
  try {
    const row = await model.unlinkProduct(
      Number(req.params.id),
      Number(req.params.productId),
    );
    if (!row) {
      return res.status(404).json({ success: false, message: "Product is not linked" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

module.exports = { list, get, create, update, remove, linkProduct, unlinkProduct };
