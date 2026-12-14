const model = require("../models/inventoryTools.model");
const { logAudit } = require("../services/audit.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const lookup = async (req, res) => {
  try {
    ok(res, await model.lookup(req.query.code || req.query.barcode));
  } catch (e) {
    fail(res, e);
  }
};

const setBarcode = async (req, res) => {
  try {
    const row = await model.setBarcode(Number(req.params.id), req.body?.barcode);
    await logAudit({
      req,
      action: "inventory.barcode_changed",
      targetType: "inventory",
      targetId: row.id,
      after: { barcode: row.barcode },
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const adjust = async (req, res) => {
  try {
    const row = await model.adjustStock(
      Number(req.params.id),
      req.body?.change,
      req.body?.note,
      req.user.id,
    );
    await logAudit({
      req,
      action: "inventory.adjusted",
      targetType: "inventory",
      targetId: row.inventory_id,
      after: { change: Number(req.body?.change), stock_quantity: row.stock_quantity },
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const alerts = async (req, res) => {
  try {
    ok(res, await model.lowStockAlerts());
  } catch (e) {
    fail(res, e);
  }
};

const movements = async (req, res) => {
  try {
    ok(res, await model.adjustmentHistory(Number(req.params.id)));
  } catch (e) {
    fail(res, e);
  }
};

module.exports = { lookup, setBarcode, adjust, alerts, movements };
