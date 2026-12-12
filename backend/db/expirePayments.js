// Cancels pending orders whose payment window has closed and releases their
// stock. The server runs the same sweep on a timer; this is for manual use.
require("dotenv").config();

const { pool } = require("../src/config/db");
const {
  expireStaleOrders,
} = require("../src/services/paymentLifecycle.service");

(async () => {
  try {
    const result = await expireStaleOrders();
    console.log(
      result.expired === 0
        ? "No orders past their payment window."
        : `Cancelled ${result.expired} order(s): ${result.orders
            .map((order) => `#${order.id}`)
            .join(", ")}`,
    );
  } catch (error) {
    console.error("Expiry sweep failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
