const service = require("../services/emailTemplate.service");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const list = async (req, res) => {
  try {
    ok(res, await service.listTemplates());
  } catch (e) {
    fail(res, e);
  }
};

const save = async (req, res) => {
  try {
    ok(res, await service.saveTemplate(req.params.key, req.body || {}, req.user.id));
  } catch (e) {
    fail(res, e);
  }
};

const preview = async (req, res) => {
  try {
    const { key, subject, body_html } = req.body || {};
    ok(res, service.previewTemplate(key, { subject, body_html }));
  } catch (e) {
    fail(res, e);
  }
};

module.exports = { list, save, preview };
