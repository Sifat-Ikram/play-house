const { pool } = require("../config/db");

// Email templates the admin can edit. If no active template exists in the
// database, the built-in code template is used. Nothing breaks.

const KNOWN_KEYS = [
  "order_placed",
  "payment_submitted",
  "payment_approved",
  "payment_rejected",
  "refund_recorded",
  "order_confirmed",
  "order_shipped",
  "order_delivered",
  "order_cancelled",
  "order_return_requested",
  "order_returned",
  "order_refunded",
  "password_reset",
  "support_ticket",
  "abandoned_cart",
];

const TEMPLATE_INFO = {
  order_placed: "Order received",
  payment_submitted: "Payment submitted",
  payment_approved: "Payment approved",
  payment_rejected: "Payment rejected",
  refund_recorded: "Refund recorded",
  order_confirmed: "Order confirmed",
  order_shipped: "Order shipped",
  order_delivered: "Order delivered",
  order_cancelled: "Order cancelled",
  order_return_requested: "Return requested",
  order_returned: "Return completed",
  order_refunded: "Refund completed",
  password_reset: "Password reset link",
  support_ticket: "Support ticket update",
  abandoned_cart: "Abandoned cart reminder",
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const PLACEHOLDERS = {
  order_id: (v) => v.order?.id ?? "",
  customer_name: (v) => v.order?.name || v.name || "friend",
  order_total: (v) => `BDT ${Number(v.order?.total || 0).toLocaleString("en-BD")}`,
  payment_method: (v) => v.labelText || "",
  transaction_id: (v) => v.transaction?.transaction_id || "",
  payment_amount: (v) => `BDT ${Number(v.amount || 0).toLocaleString("en-BD")}`,
  refund_amount: (v) => `BDT ${Number(v.refund?.amount || 0).toLocaleString("en-BD")}`,
  note: (v) => v.note || "",
  status: (v) => v.order?.status || v.status || "",
  phone: (v) => v.order?.phone || v.phone || "",
  reset_link: (v) => v.resetLink || "",
  ticket_subject: (v) => v.ticket?.subject || "",
  ticket_status: (v) => v.ticket?.status || "",
  ticket_reply: (v) => v.ticket?.admin_reply || "",
  cart_value: (v) => v.cart_value || "",
  item_count: (v) => v.item_count ?? "",
  cart_link: (v) => v.cart_link || "",
};

// Sample values used by the admin preview. They never touch real data.
const SAMPLE_VARS = {
  order: {
    id: 1042,
    name: "Ayesha",
    total: 2450,
    phone: "01712345678",
    status: "shipped",
  },
  name: "Ayesha",
  labelText: "bKash",
  transaction: { transaction_id: "8N7A2K9Q1" },
  amount: 2450,
  refund: { amount: 1200 },
  note: "Paid twice by mistake",
  resetLink: "https://your-store.example/reset-password?token=sample-token",
  ticket: {
    id: 57,
    subject: "Where is my order?",
    status: "in_progress",
    admin_reply: "We checked with the courier. Your parcel arrives tomorrow.",
  },
  cart_value: "BDT 2,450",
  item_count: 2,
  cart_link: "https://your-store.example/checkout",
};

const renderCustom = (template, subject, bodyHtml, vars) => {
  const render = (text) =>
    String(text || "").replace(/\{\{(\w+)\}\}/g, (match, key) => {
      const fn = PLACEHOLDERS[key];
      return fn ? escapeHtml(fn(vars)) : match;
    });

  return {
    subject: render(subject),
    html: render(bodyHtml),
  };
};

const loadCustom = async (key) => {
  try {
    const result = await pool.query(
      `SELECT subject, body_html FROM email_templates
       WHERE template_key = $1 AND is_active = true;`,
      [key],
    );
    return result.rows[0] || null;
  } catch (error) {
    // Table may not exist before migration 010 runs.
    if (error.code === "42P01") return null;
    throw error;
  }
};

const renderTemplate = async (key, fallbackSubject, fallbackHtml, vars = {}) => {
  const custom = await loadCustom(key);
  if (custom && (custom.subject || custom.body_html)) {
    return renderCustom(key, custom.subject, custom.body_html, vars);
  }
  return { subject: fallbackSubject, html: fallbackHtml };
};

const listTemplates = async () => {
  let rows = [];
  try {
    const result = await pool.query(
      `SELECT template_key, subject, body_html, is_active, updated_at
       FROM email_templates ORDER BY template_key;`,
    );
    rows = result.rows;
  } catch (error) {
    if (error.code !== "42P01") throw error;
  }
  const byKey = Object.fromEntries(rows.map((r) => [r.template_key, r]));
  return KNOWN_KEYS.map((key) => ({
    template_key: key,
    label: TEMPLATE_INFO[key] || key,
    subject: byKey[key]?.subject || "",
    body_html: byKey[key]?.body_html || "",
    is_active: Boolean(byKey[key]?.is_active),
    updated_at: byKey[key]?.updated_at || null,
    using_default: !byKey[key]?.is_active,
  }));
};

const saveTemplate = async (key, data, adminId) => {
  if (!KNOWN_KEYS.includes(key)) {
    const error = new Error("Unknown email template");
    error.statusCode = 400;
    throw error;
  }
  const subject = String(data.subject || "").trim();
  const body = String(data.body_html || "").trim();
  const isActive = data.is_active === true;

  const result = await pool.query(
    `INSERT INTO email_templates (template_key, subject, body_html, is_active, updated_by)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (template_key) DO UPDATE SET
       subject = EXCLUDED.subject,
       body_html = EXCLUDED.body_html,
       is_active = EXCLUDED.is_active,
       updated_by = EXCLUDED.updated_by,
       updated_at = NOW()
     RETURNING *;`,
    [key, subject, body, isActive, adminId || null],
  );
  return result.rows[0];
};

// Renders the unsaved text from the admin form with sample values.
const previewTemplate = (key, data = {}) => {
  if (!KNOWN_KEYS.includes(key)) {
    const error = new Error("Unknown email template");
    error.statusCode = 400;
    throw error;
  }
  return renderCustom(key, data.subject, data.body_html, SAMPLE_VARS);
};

module.exports = {
  KNOWN_KEYS,
  TEMPLATE_INFO,
  SAMPLE_VARS,
  escapeHtml,
  renderCustom,
  renderTemplate,
  listTemplates,
  saveTemplate,
  previewTemplate,
};
