const { pool } = require("../config/db");

// Fallback limiter used when Postgres is unreachable. Without this, a database
// outage silently disabled every rate limit (auth brute-force included).
const memoryBuckets = new Map();

const memoryHit = ({ key, max, windowMs }) => {
  const now = Date.now();
  const bucket = memoryBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    const resetAt = now + windowMs;
    memoryBuckets.set(key, { count: 1, resetAt });
    return { count: 1, resetAt };
  }

  bucket.count += 1;
  return bucket;
};

const sweepMemory = (windowMs) => {
  if (Math.random() > 0.05) return;
  const now = Date.now();
  for (const [key, bucket] of memoryBuckets) {
    if (bucket.resetAt <= now) memoryBuckets.delete(key);
  }
  if (memoryBuckets.size > 10_000) memoryBuckets.clear();
};

const rateLimit =
  ({ name, max, windowMinutes }) =>
  async (req, res, next) => {
    const windowMs = windowMinutes * 60 * 1000;
    const key = `${name}:${req.ip}`;

    let count = 0;
    let resetAt = Date.now() + windowMs;

    try {
      const result = await pool.query(
        `INSERT INTO rate_limits (key, count, reset_at)
       VALUES ($1, 1, NOW() + $2::interval)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN rate_limits.reset_at < NOW() THEN 1 ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at < NOW() THEN NOW() + $2::interval ELSE rate_limits.reset_at END
       RETURNING count, reset_at;`,
        [key, `${windowMinutes} minutes`],
      );

      count = result.rows[0].count;
      resetAt = new Date(result.rows[0].reset_at).getTime();

      if (Math.random() < 0.01) {
        pool
          .query(
            `DELETE FROM rate_limits WHERE reset_at < NOW() - INTERVAL '1 day'`,
          )
          .catch(() => {});
      }
    } catch (error) {
      console.error("Rate limit store unavailable, using memory fallback:", error.message);
      const bucket = memoryHit({ key, max, windowMs });
      count = bucket.count;
      resetAt = bucket.resetAt;
      sweepMemory(windowMs);
    }

    if (count > max) {
      const retrySec = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
      res.set("Retry-After", String(retrySec));
      return res.status(429).json({
        success: false,
        message: `Too many requests. Please try again in ${Math.ceil(
          retrySec / 60,
        )} minute(s).`,
      });
    }

    return next();
  };

module.exports = { rateLimit };
