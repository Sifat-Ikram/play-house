const { pool } = require("../config/db");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Spend and inactivity limits for the segments. Change them here.
const SEGMENTS = {
  repeat: "At least 2 orders",
  vip: "Spent BDT 20,000 or more",
  inactive: "No order in 60 days",
  new: "Exactly 1 order",
  opted_out: "Turned marketing email off",
};

const listCustomers = async ({ q, segment } = {}) => {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone_number, u.created_at::date AS joined,
            u.marketing_opt_in, u.customer_tags,
            COUNT(o.id)::int AS orders,
            COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0)::float AS total_spent,
            COALESCE(AVG(o.total) FILTER (WHERE o.status <> 'cancelled'), 0)::float AS avg_order,
            MAX(o.created_at) AS last_order_at,
            (SELECT COUNT(*)::int FROM customer_notes n WHERE n.user_id = u.id)::int AS note_count
     FROM users u
     LEFT JOIN orders o ON o.user_id = u.id
     WHERE u.role = 'user'
       AND ($1::text IS NULL OR u.name ILIKE $1::text OR u.email ILIKE $1::text
            OR u.phone_number ILIKE $1::text)
     GROUP BY u.id
     HAVING ($2::text IS NULL
        OR ($2::text = 'repeat' AND COUNT(o.id) >= 2)
        OR ($2::text = 'vip' AND COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0) >= 20000)
        OR ($2::text = 'inactive' AND (MAX(o.created_at) IS NULL OR MAX(o.created_at) < NOW() - INTERVAL '60 days'))
        OR ($2::text = 'new' AND COUNT(o.id) = 1)
        OR ($2::text = 'opted_out' AND u.marketing_opt_in = false))
     ORDER BY total_spent DESC, u.created_at DESC
     LIMIT 300;`,
    [q ? `%${q}%` : null, segment || null],
  );
  return result.rows;
};

const getCustomer = async (id) => {
  const customer = (
    await pool.query(
      `SELECT u.id, u.name, u.email, u.phone_number, u.role,
              u.created_at::date AS joined, u.marketing_opt_in, u.customer_tags,
              COUNT(o.id)::int AS orders,
              COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0)::float AS total_spent,
              MAX(o.created_at) AS last_order_at
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       WHERE u.id = $1
       GROUP BY u.id;`,
      [id],
    )
  ).rows[0];

  if (!customer) return null;

  const notes = await pool.query(
    `SELECT n.id, n.note, n.created_at, a.name AS admin_name
     FROM customer_notes n
     LEFT JOIN users a ON a.id = n.admin_id
     WHERE n.user_id = $1
     ORDER BY n.created_at DESC;`,
    [id],
  );

  return { ...customer, notes: notes.rows };
};

const addNote = async (userId, note, adminId) => {
  const value = String(note || "").trim();
  if (!value) throw bad("Write the note first");
  if (value.length > 2000) throw bad("Note is too long");

  const result = await pool.query(
    `INSERT INTO customer_notes (user_id, admin_id, note)
     VALUES ($1,$2,$3) RETURNING *;`,
    [userId, adminId || null, value],
  );
  return result.rows[0];
};

const removeNote = async (noteId) => {
  const result = await pool.query(
    `DELETE FROM customer_notes WHERE id = $1 RETURNING id;`,
    [noteId],
  );
  return result.rows[0] || null;
};

const savePreferences = async (userId, data) => {
  const tags = Array.isArray(data.customer_tags)
    ? data.customer_tags
        .map((tag) => String(tag).trim())
        .filter(Boolean)
        .slice(0, 10)
    : null;

  const result = await pool.query(
    `UPDATE users SET
       marketing_opt_in = COALESCE($1::boolean, marketing_opt_in),
       customer_tags = COALESCE($2::text[], customer_tags)
     WHERE id = $3
     RETURNING id, marketing_opt_in, customer_tags;`,
    [
      data.marketing_opt_in === undefined ? null : data.marketing_opt_in === true,
      tags,
      userId,
    ],
  );
  return result.rows[0] || null;
};

module.exports = {
  SEGMENTS,
  listCustomers,
  getCustomer,
  addNote,
  removeNote,
  savePreferences,
};
