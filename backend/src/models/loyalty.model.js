const crypto = require("crypto");
const { pool } = require("../config/db");
const platform = require("./platform.model");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const tierFor = (lifetime) => {
  const points = Number(lifetime) || 0;
  if (points >= 2000) return "Gold";
  if (points >= 500) return "Silver";
  return "Bronze";
};

const ensureAccount = async (userId, client = pool) => {
  const result = await client.query(
    `INSERT INTO loyalty_accounts (user_id)
     VALUES ($1) ON CONFLICT (user_id) DO NOTHING
     RETURNING *;`,
    [userId],
  );
  if (result.rows[0]) return result.rows[0];
  const existing = await client.query(
    `SELECT * FROM loyalty_accounts WHERE user_id = $1;`,
    [userId],
  );
  return existing.rows[0];
};

const getSummary = async (userId) => {
  const account = await ensureAccount(userId);
  const history = await pool.query(
    `SELECT id, points, reason, order_id, created_at
     FROM loyalty_transactions WHERE user_id = $1
     ORDER BY created_at DESC LIMIT 50;`,
    [userId],
  );
  const referral = await ensureReferralCode(userId);
  return { ...account, history: history.rows, referral };
};

const award = async (userId, points, reason, orderId = null) => {
  const amount = Math.trunc(Number(points) || 0);
  if (amount <= 0) return null;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await ensureAccount(userId, client);
    const updated = await client.query(
      `UPDATE loyalty_accounts SET
         points = points + $1,
         lifetime_points = lifetime_points + $1,
         updated_at = NOW()
       WHERE user_id = $2 RETURNING *;`,
      [amount, userId],
    );
    await client.query(
      `UPDATE loyalty_accounts SET tier = $1 WHERE user_id = $2;`,
      [tierFor(updated.rows[0].lifetime_points), userId],
    );
    await client.query(
      `INSERT INTO loyalty_transactions (user_id, points, reason, order_id)
       VALUES ($1,$2,$3,$4);`,
      [userId, amount, String(reason || "Points earned"), orderId],
    );
    await client.query("COMMIT");
    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// Called after an order is paid or delivered. One award per order.
const awardForOrder = async (orderId) => {
  try {
    const order = (
      await pool.query(`SELECT id, user_id, total, status FROM orders WHERE id = $1;`, [
        orderId,
      ])
    ).rows[0];
    if (!order?.user_id) return null;

    const used = await pool.query(
      `SELECT id FROM loyalty_transactions
       WHERE order_id = $1 AND reason = 'Order earned';`,
      [orderId],
    );
    if (used.rows[0]) return null;

    let settings = null;
    try {
      settings = await platform.getSettings();
    } catch (error) {
      if (error.code !== "42P01") throw error;
    }
    const rate = Number(settings?.loyalty_points_per_100 ?? 1);
    const points = Math.floor((Number(order.total) / 100) * rate);
    if (points <= 0) return null;
    return award(order.user_id, points, "Order earned", orderId);
  } catch (error) {
    // Points are a bonus. A failure must never break a payment or delivery.
    return null;
  }
};

// Used by the order transaction. Locks the account so two orders cannot spend
// the same points.
const redeem = async (client, userId, requestedPoints, subtotal) => {
  const wanted = Math.trunc(Number(requestedPoints) || 0);
  if (!userId || wanted <= 0) return { points: 0, discount: 0 };

  await ensureAccount(userId, client);
  const account = (
    await client.query(
      `SELECT * FROM loyalty_accounts WHERE user_id = $1 FOR UPDATE;`,
      [userId],
    )
  ).rows[0];

  const points = Math.min(wanted, Number(account.points) || 0, Math.floor(subtotal));
  if (points <= 0) return { points: 0, discount: 0 };

  await client.query(
    `UPDATE loyalty_accounts SET points = points - $1, updated_at = NOW()
     WHERE user_id = $2;`,
    [points, userId],
  );
  await client.query(
    `INSERT INTO loyalty_transactions (user_id, points, reason)
     VALUES ($1,$2,'Redeemed at checkout');`,
    [userId, -points],
  );
  return { points, discount: points };
};

const ensureReferralCode = async (userId) => {
  const existing = await pool.query(
    `SELECT * FROM referrals WHERE referrer_user_id = $1 ORDER BY id ASC LIMIT 1;`,
    [userId],
  );
  if (existing.rows[0]) {
    return { code: existing.rows[0].code, status: existing.rows[0].status };
  }

  let code = "";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    code = `PH${userId}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    try {
      const created = await pool.query(
        `INSERT INTO referrals (referrer_user_id, code)
         VALUES ($1,$2) RETURNING code, status;`,
        [userId, code],
      );
      return created.rows[0];
    } catch (error) {
      if (error.code !== "23505") throw error;
    }
  }
  throw bad("Could not create a referral code. Please try again.");
};

const claimReferral = async (userId, rawCode) => {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) throw bad("Enter a referral code");

  const referral = (
    await pool.query(`SELECT * FROM referrals WHERE code = $1;`, [code])
  ).rows[0];
  if (!referral) throw bad("This referral code is not valid");
  if (referral.referrer_user_id === userId) {
    throw bad("You cannot use your own referral code");
  }
  if (referral.status === "completed") throw bad("This code is already used");

  const already = await pool.query(
    `SELECT id FROM referrals WHERE referee_user_id = $1 AND status = 'completed';`,
    [userId],
  );
  if (already.rows[0]) throw bad("You have already used a referral code");

  let settings = null;
  try {
    settings = await platform.getSettings();
  } catch (error) {
    if (error.code !== "42P01") throw error;
  }
  const reward = Number(settings?.referral_reward_points ?? 50);

  await pool.query(
    `UPDATE referrals SET referee_user_id = $1, status = 'completed',
       reward_points = $2, completed_at = NOW()
     WHERE id = $3;`,
    [userId, reward, referral.id],
  );
  await award(referral.referrer_user_id, reward, "Referral reward");
  await award(userId, reward, "Referral welcome bonus");
  return { code, reward_points: reward };
};

module.exports = {
  getSummary,
  award,
  awardForOrder,
  redeem,
  ensureReferralCode,
  claimReferral,
};
