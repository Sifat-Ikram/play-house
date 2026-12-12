const { pool } = require("../config/db");

const startedAt = Date.now();

// Liveness only: the process is up and can answer. No database call, so a
// deploy platform never restarts a healthy process during a short DB hiccup.
const health = (req, res) =>
  res.status(200).json({
    success: true,
    message: "API is running",
    uptime_seconds: Math.floor((Date.now() - startedAt) / 1000),
    environment: process.env.NODE_ENV || "development",
  });

// Readiness: the database answers, so this instance can serve real traffic.
const ready = async (req, res) => {
  try {
    await pool.query("SELECT 1;");
    return res
      .status(200)
      .json({ success: true, database: "up", uptime_seconds: Math.floor((Date.now() - startedAt) / 1000) });
  } catch (error) {
    return res
      .status(503)
      .json({ success: false, database: "down", message: "Database is not reachable" });
  }
};

module.exports = { health, ready };
