const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");

const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const readState = async () => {
  let completedAt = null;
  try {
    completedAt = (
      await pool.query(`SELECT setup_completed_at FROM store_settings WHERE id = 1;`)
    ).rows[0]?.setup_completed_at;
  } catch (error) {
    if (error.code !== "42P01") throw error;
  }

  const admins = await pool.query(
    `SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin';`,
  );

  return {
    completed: Boolean(completedAt),
    completed_at: completedAt,
    admin_count: admins.rows[0]?.count || 0,
  };
};

const status = async (req, res) => {
  try {
    const state = await readState();
    ok(res, {
      ...state,
      // The setup form is allowed only before the store is locked and before
      // any admin exists.
      can_run: !state.completed && state.admin_count === 0,
    });
  } catch (e) {
    fail(res, e);
  }
};

// First-time setup: creates the first admin and locks the form for good.
const run = async (req, res) => {
  try {
    const state = await readState();
    if (state.completed || state.admin_count > 0) {
      return res.status(409).json({
        success: false,
        message: "Setup is already complete. Please log in.",
      });
    }

    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const storeName = String(req.body?.store_name || "").trim();

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Name, email and password are required" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res
        .status(400)
        .json({ success: false, message: "Please provide a valid email address" });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ success: false, message: "Use a password of at least 8 characters" });
    }

    const taken = await pool.query(`SELECT id FROM users WHERE LOWER(email) = $1;`, [
      email,
    ]);
    if (taken.rows[0]) {
      return res.status(409).json({
        success: false,
        message: "This email already has an account. Ask an admin to promote it.",
      });
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1,$2,$3,'admin') RETURNING id, name, email, role;`,
      [name, email, hash],
    );

    try {
      if (storeName) {
        await pool.query(
          `UPDATE store_settings SET store_name = $1, setup_completed_at = NOW()
           WHERE id = 1;`,
          [storeName],
        );
      } else {
        await pool.query(
          `UPDATE store_settings SET setup_completed_at = NOW() WHERE id = 1;`,
        );
      }
    } catch (error) {
      if (error.code !== "42P01") throw error;
    }

    ok(res, { user: user.rows[0] }, 201);
  } catch (e) {
    fail(res, e);
  }
};

module.exports = { status, run };
