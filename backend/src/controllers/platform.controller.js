const model = require("../models/platform.model");
const notification = require("../services/notification.service");
const { logAudit } = require("../services/audit.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

// ---------- public ----------

const settings = async (req, res) => {
  try {
    ok(res, await model.publicSettings());
  } catch (e) {
    fail(res, e);
  }
};

const checkCoupon = async (req, res) => {
  try {
    ok(
      res,
      await model.checkCoupon(req.body?.code, Number(req.body?.subtotal) || 0),
    );
  } catch (e) {
    fail(res, e);
  }
};

const createTicket = async (req, res) => {
  try {
    ok(res, await model.createTicket(req.body || {}, req.user?.id || null), 201);
  } catch (e) {
    fail(res, e);
  }
};

const myTickets = async (req, res) => {
  try {
    ok(res, await model.listMyTickets(req.user.id));
  } catch (e) {
    fail(res, e);
  }
};

const listQuestions = async (req, res) => {
  try {
    ok(res, await model.listQuestions(Number(req.params.productId)));
  } catch (e) {
    fail(res, e);
  }
};

const askQuestion = async (req, res) => {
  try {
    ok(
      res,
      await model.askQuestion(
        Number(req.params.productId),
        req.body || {},
        req.user?.id || null,
      ),
      201,
    );
  } catch (e) {
    fail(res, e);
  }
};

// ---------- admin ----------

const getSettings = async (req, res) => {
  try {
    ok(res, await model.getSettings());
  } catch (e) {
    fail(res, e);
  }
};

const saveSettings = async (req, res) => {
  try {
    const row = await model.updateSettings(req.body || {});
    await logAudit({
      req,
      action: "settings.updated",
      targetType: "store_settings",
      targetId: 1,
      after: req.body || {},
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const listCoupons = async (req, res) => {
  try {
    ok(res, await model.listCoupons());
  } catch (e) {
    fail(res, e);
  }
};

const createCoupon = async (req, res) => {
  try {
    ok(res, await model.createCoupon(req.body || {}), 201);
  } catch (e) {
    fail(res, e);
  }
};

const updateCoupon = async (req, res) => {
  try {
    const row = await model.updateCoupon(Number(req.params.id), req.body || {});
    if (!row) return res.status(404).json({ success: false, message: "Coupon not found" });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const deleteCoupon = async (req, res) => {
  try {
    const row = await model.deleteCoupon(Number(req.params.id));
    if (!row) return res.status(404).json({ success: false, message: "Coupon not found" });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const listTickets = async (req, res) => {
  try {
    ok(res, await model.listTickets(req.query.status));
  } catch (e) {
    fail(res, e);
  }
};

const updateTicket = async (req, res) => {
  try {
    const row = await model.updateTicket(
      Number(req.params.id),
      req.body || {},
      req.user.id,
    );
    if (!row) return res.status(404).json({ success: false, message: "Ticket not found" });

    // Fire-and-forget: a mail failure never fails the admin action.
    notification.notifySupportTicket(row);

    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const listAllQuestions = async (req, res) => {
  try {
    ok(res, await model.listAllQuestions());
  } catch (e) {
    fail(res, e);
  }
};

const answerQuestion = async (req, res) => {
  try {
    const row = await model.answerQuestion(
      Number(req.params.id),
      req.body || {},
      req.user.id,
    );
    if (!row) return res.status(404).json({ success: false, message: "Question not found" });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const profit = async (req, res) => {
  try {
    ok(res, await model.profitReport(req.query.from, req.query.to));
  } catch (e) {
    fail(res, e);
  }
};

const cell = (v) => {
  let s =
    v === null || v === undefined
      ? ""
      : v instanceof Date
        ? v.toISOString().slice(0, 10)
        : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

const toCsv = (rows) => {
  if (!rows.length) return "No data\n";
  const cols = Object.keys(rows[0]);
  return [
    cols.join(","),
    ...rows.map((r) => cols.map((c) => cell(r[c])).join(",")),
  ].join("\n");
};

const exportCsv = async (req, res) => {
  try {
    const { type } = req.params;
    if (!["customers", "financial"].includes(type)) {
      return res.status(400).json({ success: false, message: "Unknown export type" });
    }
    const rows =
      type === "customers"
        ? await model.customerRows()
        : await model.financialRows(req.query.from, req.query.to);

    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", `attachment; filename="${type}.csv"`);
    res.status(200).send("\uFEFF" + toCsv(rows));
  } catch (e) {
    fail(res, e);
  }
};

module.exports = {
  settings,
  checkCoupon,
  createTicket,
  myTickets,
  listQuestions,
  askQuestion,
  listAllQuestions,
  getSettings,
  saveSettings,
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  listTickets,
  updateTicket,

  answerQuestion,
  profit,
  exportCsv,
};
