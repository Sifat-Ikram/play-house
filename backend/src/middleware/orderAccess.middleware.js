const { pool } = require("../config/db");

// A guest order (user_id IS NULL) must never be readable with a bare order id.
// Guests use the phone-verified /api/orders/track endpoint instead.
const guardOrderAccess = async (req, res, next) => {
  try {
    const r = await pool.query(`SELECT user_id FROM orders WHERE id = $1;`, [
      req.params.id,
    ]);
    const order = r.rows[0];

    const notFound = () =>
      res.status(404).json({ success: false, message: "Order not found" });

    if (!order) return notFound();
    if (!req.user) return notFound();
    if (!order.user_id || order.user_id !== req.user.id) return notFound();

    return next();
  } catch (e) {
    return next(e);
  }
};

module.exports = { guardOrderAccess };
