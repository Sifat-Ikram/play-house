const { pool } = require("../config/db");

const getOrderForDispatch = async (orderId) => {
  const result = await pool.query(
    `SELECT id, name, email, phone, shipping_address, city, total,
            payment_method, payment_status, status,
            courier_consignment_id, courier_tracking_code, courier_status
     FROM orders WHERE id = $1;`,
    [orderId],
  );
  return result.rows[0] || null;
};

const saveShipment = async (
  orderId,
  { provider, consignmentId, trackingCode, status, note },
) => {
  const result = await pool.query(
    `UPDATE orders SET
       courier_provider = $1,
       courier_consignment_id = $2,
       courier_tracking_code = $3,
       courier_status = $4,
       courier_note = $5,
       courier_dispatched_at = COALESCE(courier_dispatched_at, CURRENT_TIMESTAMP),
       courier_synced_at = CURRENT_TIMESTAMP,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $6
     RETURNING courier_provider, courier_consignment_id, courier_tracking_code,
               courier_status, courier_note, courier_dispatched_at,
               courier_synced_at;`,
    [provider, consignmentId, trackingCode, status, note, orderId],
  );
  return result.rows[0];
};

const updateCourierStatus = async (orderId, status) => {
  const result = await pool.query(
    `UPDATE orders SET courier_status = $1,
       courier_synced_at = CURRENT_TIMESTAMP,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
     RETURNING courier_provider, courier_consignment_id, courier_tracking_code,
               courier_status, courier_note, courier_dispatched_at,
               courier_synced_at;`,
    [status, orderId],
  );
  return result.rows[0];
};

module.exports = { getOrderForDispatch, saveShipment, updateCourierStatus };
