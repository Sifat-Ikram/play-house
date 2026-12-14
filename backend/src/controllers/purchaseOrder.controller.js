const model = require("../models/purchaseOrder.model");
const { logAudit } = require("../services/audit.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const list = async (req, res) => {
  try {
    ok(res, await model.listPurchaseOrders(req.query.status));
  } catch (e) {
    fail(res, e);
  }
};

const get = async (req, res) => {
  try {
    const row = await model.getPurchaseOrder(Number(req.params.id));
    if (!row) {
      return res
        .status(404)
        .json({ success: false, message: "Purchase order not found" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const create = async (req, res) => {
  try {
    const row = await model.createPurchaseOrder(req.body || {}, req.user.id);
    await logAudit({
      req,
      action: "purchase_order.created",
      targetType: "purchase_order",
      targetId: row.id,
      after: { total_cost: row.total_cost, supplier_id: row.supplier_id },
    });
    ok(res, row, 201);
  } catch (e) {
    fail(res, e);
  }
};

const receive = async (req, res) => {
  try {
    const row = await model.receivePurchaseOrder(
      Number(req.params.id),
      req.body?.items,
      req.user.id,
    );
    await logAudit({
      req,
      action: "purchase_order.received",
      targetType: "purchase_order",
      targetId: row.id,
      after: { status: row.status, items: req.body?.items || [] },
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const cancel = async (req, res) => {
  try {
    const row = await model.cancelPurchaseOrder(Number(req.params.id));
    await logAudit({
      req,
      action: "purchase_order.cancelled",
      targetType: "purchase_order",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

module.exports = { list, get, create, receive, cancel };
