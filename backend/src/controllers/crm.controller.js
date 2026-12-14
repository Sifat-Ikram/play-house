const model = require("../models/crm.model");
const { logAudit } = require("../services/audit.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const list = async (req, res) => {
  try {
    ok(res, await model.listCustomers({ q: req.query.q, segment: req.query.segment }));
  } catch (e) {
    fail(res, e);
  }
};

const segments = async (req, res) => {
  ok(res, model.SEGMENTS);
};

const get = async (req, res) => {
  try {
    const row = await model.getCustomer(Number(req.params.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const addNote = async (req, res) => {
  try {
    const row = await model.addNote(
      Number(req.params.id),
      req.body?.note,
      req.user.id,
    );
    await logAudit({
      req,
      action: "customer.note_added",
      targetType: "user",
      targetId: req.params.id,
    });
    ok(res, row, 201);
  } catch (e) {
    fail(res, e);
  }
};

const removeNote = async (req, res) => {
  try {
    const row = await model.removeNote(Number(req.params.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Note not found" });
    }
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

const savePreferences = async (req, res) => {
  try {
    const row = await model.savePreferences(Number(req.params.id), req.body || {});
    if (!row) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }
    await logAudit({
      req,
      action: "customer.preferences_updated",
      targetType: "user",
      targetId: req.params.id,
      after: { marketing_opt_in: row.marketing_opt_in, tags: row.customer_tags },
    });
    ok(res, row);
  } catch (e) {
    fail(res, e);
  }
};

module.exports = { list, segments, get, addNote, removeNote, savePreferences };
