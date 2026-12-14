const { pool } = require("../config/db");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const clean = (data) => {
  const amount = Number(data.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw bad("Enter an amount above zero");
  }
  const description = String(data.description || "").trim();
  if (!description) throw bad("Description is required");
  if (description.length > 300) throw bad("Description is too long");

  const spentAt = String(data.spent_at || "").trim();
  if (spentAt && !/^\d{4}-\d{2}-\d{2}$/.test(spentAt)) {
    throw bad("Use a date like 2026-01-31");
  }

  return {
    category_id: data.category_id ? Number(data.category_id) : null,
    spent_at: spentAt || null,
    amount: Math.round(amount * 100) / 100,
    description,
    payment_method: String(data.payment_method || "").trim() || null,
    attachment_url: String(data.attachment_url || "").trim() || null,
  };
};

const listCategories = async () => {
  const result = await pool.query(
    `SELECT c.id, c.name, c.is_active,
            (SELECT COUNT(*)::int FROM expenses e WHERE e.category_id = c.id) AS usage_count
     FROM expense_categories c
     ORDER BY c.is_active DESC, c.name ASC;`,
  );
  return result.rows;
};

const createCategory = async (name) => {
  const value = String(name || "").trim();
  if (!value) throw bad("Category name is required");
  try {
    const result = await pool.query(
      `INSERT INTO expense_categories (name) VALUES ($1) RETURNING *;`,
      [value],
    );
    return result.rows[0];
  } catch (error) {
    if (error.code === "23505") throw bad("This category already exists");
    throw error;
  }
};

const removeCategory = async (id) => {
  const used = await pool.query(
    `SELECT COUNT(*)::int AS count FROM expenses WHERE category_id = $1;`,
    [id],
  );
  if (used.rows[0].count > 0) {
    throw bad("This category is used by an expense. Turn it off instead.");
  }
  const result = await pool.query(
    `DELETE FROM expense_categories WHERE id = $1 RETURNING id;`,
    [id],
  );
  return result.rows[0] || null;
};

const listExpenses = async ({ from, to, categoryId } = {}) => {
  const result = await pool.query(
    `SELECT e.id, e.spent_at, e.amount, e.description, e.payment_method,
            e.attachment_url, e.created_at, e.category_id,
            c.name AS category_name, u.name AS admin_name
     FROM expenses e
     LEFT JOIN expense_categories c ON c.id = e.category_id
     LEFT JOIN users u ON u.id = e.created_by
     WHERE ($1::date IS NULL OR e.spent_at >= $1::date)
       AND ($2::date IS NULL OR e.spent_at <= $2::date)
       AND ($3::int IS NULL OR e.category_id = $3::int)
     ORDER BY e.spent_at DESC, e.id DESC
     LIMIT 500;`,
    [from || null, to || null, categoryId || null],
  );
  return result.rows;
};

const summary = async ({ from, to } = {}) => {
  const result = await pool.query(
    `SELECT COALESCE(c.name, 'Uncategorised') AS category,
            COALESCE(SUM(e.amount), 0)::float AS total,
            COUNT(*)::int AS count
     FROM expenses e
     LEFT JOIN expense_categories c ON c.id = e.category_id
     WHERE ($1::date IS NULL OR e.spent_at >= $1::date)
       AND ($2::date IS NULL OR e.spent_at <= $2::date)
     GROUP BY COALESCE(c.name, 'Uncategorised')
     ORDER BY total DESC;`,
    [from || null, to || null],
  );

  const total = result.rows.reduce((sum, row) => sum + Number(row.total), 0);
  return {
    total: Math.round(total * 100) / 100,
    by_category: result.rows,
  };
};

const createExpense = async (data, adminId) => {
  const d = clean(data);
  const result = await pool.query(
    `INSERT INTO expenses
       (category_id, spent_at, amount, description, payment_method,
        attachment_url, created_by)
     VALUES ($1, COALESCE($2::date, CURRENT_DATE), $3,$4,$5,$6,$7)
     RETURNING *;`,
    [
      d.category_id,
      d.spent_at,
      d.amount,
      d.description,
      d.payment_method,
      d.attachment_url,
      adminId || null,
    ],
  );
  return result.rows[0];
};

const updateExpense = async (id, data) => {
  const d = clean(data);
  const result = await pool.query(
    `UPDATE expenses SET
       category_id = $1, spent_at = COALESCE($2::date, spent_at), amount = $3,
       description = $4, payment_method = $5, attachment_url = $6
     WHERE id = $7 RETURNING *;`,
    [
      d.category_id,
      d.spent_at,
      d.amount,
      d.description,
      d.payment_method,
      d.attachment_url,
      id,
    ],
  );
  return result.rows[0] || null;
};

const removeExpense = async (id) => {
  const result = await pool.query(
    `DELETE FROM expenses WHERE id = $1 RETURNING id;`,
    [id],
  );
  return result.rows[0] || null;
};

module.exports = {
  listCategories,
  createCategory,
  removeCategory,
  listExpenses,
  summary,
  createExpense,
  updateExpense,
  removeExpense,
  clean,
};
