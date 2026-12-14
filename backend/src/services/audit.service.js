const { pool } = require("../config/db");
const { captureError } = require("../config/sentry");

// One row per important admin action. A logging failure never breaks the
// action itself.
const logAudit = async ({
  req,
  action,
  targetType = null,
  targetId = null,
  before = null,
  after = null,
}) => {
  try {
    await pool.query(
      `INSERT INTO admin_audit_log
         (user_id, action, target_type, target_id, before_value, after_value, ip)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7);`,
      [
        req?.user?.id || null,
        action,
        targetType,
        targetId === null || targetId === undefined ? null : String(targetId),
        before ? JSON.stringify(before) : null,
        after ? JSON.stringify(after) : null,
        req?.ip || null,
      ],
    );
  } catch (error) {
    // The table appears with migration 012. Before that, stay quiet.
    if (error.code !== "42P01") captureError(error, { audit: action });
  }
};

const listAudit = async ({ action, userId, from, to, limit = 100 } = {}) => {
  const result = await pool.query(
    `SELECT a.id, a.action, a.target_type, a.target_id, a.before_value,
            a.after_value, a.ip, a.created_at,
            u.name AS admin_name, u.email AS admin_email
     FROM admin_audit_log a
     LEFT JOIN users u ON u.id = a.user_id
     WHERE ($1::text IS NULL OR a.action = $1::text)
       AND ($2::int IS NULL OR a.user_id = $2::int)
       AND ($3::date IS NULL OR a.created_at::date >= $3::date)
       AND ($4::date IS NULL OR a.created_at::date <= $4::date)
     ORDER BY a.created_at DESC
     LIMIT $5::int;`,
    [action || null, userId || null, from || null, to || null, Math.min(Number(limit) || 100, 300)],
  );
  return result.rows;
};

module.exports = { logAudit, listAudit };
