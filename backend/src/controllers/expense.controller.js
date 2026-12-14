const model = require("../models/expense.model");
const { logAudit } = require("../services/audit.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const list = async (req, res) => {
  try {
    const expenses = await model.listExpenses({
      from: req.query.from,
      to: req.query.to,
      categoryId: req.query.category ? Number(req.query.category) : null,
    });
    const totals = await model.summary({ from: req.query.from, to: req.query.to });
    ok(res, { expenses, ...totals });
  } catch (e) {
    fail(res, e);
  }
};

const categories = async (req, res) => {
  try {
    ok(res, await model.listCategories());
  } catch (e) {
    fail(res, e);
  }
};

const createCategory = async (req, res) => {
  try {
    ok(res, await model.createCategory(req.body?.name), 201);
  } catch (e) {
    fail(res, e);
  }
};

const removeCategory = async (req, res) => {
  try {
    const row = await model.removeCategory(Number(req.params.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Category not found" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const create = async (req, res) => {
  try {
    const row = await model.createExpense(req.body || {}, req.user.id);
    await logAudit({
      req,
      action: "expense.created",
      targetType: "expense",
      targetId: row.id,
      after: { amount: row.amount, description: row.description },
    });
    ok(res, row, 201);
  } catch (e) {
    fail(res, e);
  }
};

const update = async (req, res) => {
  try {
    const row = await model.updateExpense(Number(req.params.id), req.body || {});
    if (!row) {
      return res.status(404).json({ success: false, message: "Expense not found" });
    }
    await logAudit({
      req,
      action: "expense.updated",
      targetType: "expense",
      targetId: row.id,
      after: { amount: row.amount, description: row.description },
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const remove = async (req, res) => {
  try {
    const row = await model.removeExpense(Number(req.params.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Expense not found" });
    }
    await logAudit({
      req,
      action: "expense.deleted",
      targetType: "expense",
      targetId: row.id,
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

module.exports = {
  list,
  categories,
  createCategory,
  removeCategory,
  create,
  update,
  remove,
};
