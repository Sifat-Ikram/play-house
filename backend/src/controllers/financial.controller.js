const model = require("../models/financial.model");
const { listAudit } = require("../services/audit.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const summary = async (req, res) => {
  try {
    const { from, to } = req.query;
    const totals = await model.summary(from, to);
    ok(res, {
      ...totals,
      expenses_by_category: await model.expensesByCategory(from, to),
    });
  } catch (e) {
    fail(res, e);
  }
};

const audit = async (req, res) => {
  try {
    ok(
      res,
      await listAudit({
        action: req.query.action,
        userId: req.query.user ? Number(req.query.user) : null,
        from: req.query.from,
        to: req.query.to,
        limit: req.query.limit,
      }),
    );
  } catch (e) {
    fail(res, e);
  }
};

module.exports = { summary, audit };
