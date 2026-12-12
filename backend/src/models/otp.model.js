const { pool } = require("../config/db");

const getOrder = async (orderId) => {
  const result = await pool.query(
    `SELECT id, user_id, name, phone, email, status FROM orders WHERE id = $1;`,
    [orderId],
  );
  return result.rows[0] || null;
};

const lastCreatedAt = async (orderId, purpose) => {
  const result = await pool.query(
    `SELECT created_at FROM otp_codes
     WHERE order_id = $1 AND purpose = $2
     ORDER BY created_at DESC LIMIT 1;`,
    [orderId, purpose],
  );
  return result.rows[0]?.created_at || null;
};

const countRecent = async (orderId, purpose, minutes) => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count FROM otp_codes
     WHERE order_id = $1 AND purpose = $2
       AND created_at > NOW() - make_interval(mins => $3::int);`,
    [orderId, purpose, minutes],
  );
  return result.rows[0]?.count || 0;
};

const createCode = async ({
  orderId,
  destination,
  channel,
  purpose,
  codeHash,
  expiresAt,
}) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Only one active code per order/purpose.
    await client.query(
      `UPDATE otp_codes SET consumed_at = NOW()
       WHERE order_id = $1 AND purpose = $2 AND consumed_at IS NULL;`,
      [orderId, purpose],
    );

    const result = await client.query(
      `INSERT INTO otp_codes
         (order_id, destination, channel, purpose, code_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, destination, channel, purpose, expires_at;`,
      [orderId, destination, channel, purpose, codeHash, expiresAt],
    );

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const deleteCode = async (id) => {
  await pool.query(`DELETE FROM otp_codes WHERE id = $1;`, [id]);
};

const findActive = async (orderId, purpose) => {
  const result = await pool.query(
    `SELECT id, order_id, destination, channel, code_hash, attempts, expires_at
     FROM otp_codes
     WHERE order_id = $1 AND purpose = $2
       AND consumed_at IS NULL AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1;`,
    [orderId, purpose],
  );
  return result.rows[0] || null;
};

const incrementAttempts = async (id) => {
  const result = await pool.query(
    `UPDATE otp_codes SET attempts = attempts + 1
     WHERE id = $1 RETURNING attempts;`,
    [id],
  );
  return result.rows[0]?.attempts || 0;
};

const consume = async (id) => {
  await pool.query(
    `UPDATE otp_codes SET consumed_at = NOW() WHERE id = $1;`,
    [id],
  );
};

module.exports = {
  getOrder,
  lastCreatedAt,
  countRecent,
  createCode,
  deleteCode,
  findActive,
  incrementAttempts,
  consume,
};
