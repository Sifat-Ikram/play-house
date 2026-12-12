const { pool } = require("../config/db");

const ZONE_COLUMNS = `id, code, label_en, label_bn, cities, cost, eta_days, is_default, is_active`;

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const listActiveZones = async () => {
  const result = await pool.query(
    `SELECT ${ZONE_COLUMNS} FROM delivery_zones
     WHERE is_active = true
     ORDER BY is_default ASC, cost ASC;`,
  );
  return result.rows;
};

// Resolves a customer-entered city to a configured delivery zone. Falls back to
// the zone flagged is_default so an unfamiliar city never pays zero shipping.
const resolveZone = async (city, client = pool) => {
  const result = await client.query(
    `SELECT ${ZONE_COLUMNS} FROM delivery_zones
     WHERE is_active = true
     ORDER BY is_default ASC, cost ASC;`,
  );

  const normalized = String(city || "").trim().toLowerCase();
  const rows = result.rows;

  const match =
    normalized &&
    rows.find((zone) =>
      (zone.cities || []).some(
        (name) => String(name).trim().toLowerCase() === normalized,
      ),
    );

  const fallback = rows.find((zone) => zone.is_default) || rows[0];

  const zone = match || fallback;

  if (!zone) {
    const error = new Error(
      "Delivery is not configured yet. Please contact the shop.",
    );
    error.statusCode = 503;
    throw error;
  }

  return zone;
};

const listAllZones = async () => {
  const result = await pool.query(
    `SELECT ${ZONE_COLUMNS} FROM delivery_zones
     ORDER BY is_default DESC, cost ASC;`,
  );
  return result.rows;
};

const createZone = async (d) => {
  if (d.is_default && !d.is_active)
    throw bad("The default zone must be active");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (d.is_default) {
      await client.query(
        `UPDATE delivery_zones SET is_default = false;`,
      );
    }
    const result = await client.query(
      `INSERT INTO delivery_zones
         (code, label_en, label_bn, cities, cost, eta_days, is_default, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING ${ZONE_COLUMNS};`,
      [
        d.code,
        d.label_en,
        d.label_bn || null,
        d.cities || [],
        d.cost,
        d.eta_days || null,
        d.is_default,
        d.is_active,
      ],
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

// The code is never changed: past orders store it as delivery_option.
const updateZone = async (id, d) => {
  if (d.is_default && !d.is_active)
    throw bad("The default zone must be active");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const current = (
      await client.query(
        `SELECT ${ZONE_COLUMNS} FROM delivery_zones WHERE id = $1 FOR UPDATE;`,
        [id],
      )
    ).rows[0];
    if (!current) {
      await client.query("ROLLBACK");
      return null;
    }

    if (d.is_default) {
      await client.query(
        `UPDATE delivery_zones SET is_default = false WHERE id <> $1;`,
        [id],
      );
    }
    if (!d.is_active) {
      const activeOthers = await client.query(
        `SELECT COUNT(*)::int AS count FROM delivery_zones
         WHERE is_active = true AND id <> $1;`,
        [id],
      );
      if (activeOthers.rows[0].count === 0) {
        const error = new Error("At least one active delivery zone is required");
        error.statusCode = 400;
        throw error;
      }
    }

    const result = await client.query(
      `UPDATE delivery_zones SET
         label_en = $1, label_bn = $2, cities = $3, cost = $4,
         eta_days = $5, is_default = $6, is_active = $7,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING ${ZONE_COLUMNS};`,
      [
        d.label_en,
        d.label_bn || null,
        d.cities || [],
        d.cost,
        d.eta_days || null,
        d.is_default,
        d.is_active,
        id,
      ],
    );

    // Never leave the shop without a default zone: if the old default was
    // deactivated, promote another active zone.
    if (!d.is_active || !d.is_default) {
      const def = await client.query(
        `SELECT ${ZONE_COLUMNS} FROM delivery_zones
         WHERE is_active = true ORDER BY is_default DESC, cost ASC LIMIT 1;`,
      );
      const fallback = def.rows[0];
      if (fallback && !fallback.is_default) {
        await client.query(
          `UPDATE delivery_zones SET is_default = true WHERE id = $1;`,
          [fallback.id],
        );
      }
    }

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const setDefaultZone = async (id) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE delivery_zones SET is_default = false WHERE id <> $1;`,
      [id],
    );
    const result = await client.query(
      `UPDATE delivery_zones
       SET is_default = true, is_active = true, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING ${ZONE_COLUMNS};`,
      [id],
    );
    if (!result.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const removeZone = async (id) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const zone = (
      await client.query(
        `SELECT ${ZONE_COLUMNS} FROM delivery_zones WHERE id = $1 FOR UPDATE;`,
        [id],
      )
    ).rows[0];
    if (!zone) {
      await client.query("ROLLBACK");
      return null;
    }

    const remaining = await client.query(
      `SELECT COUNT(*)::int AS count FROM delivery_zones
       WHERE is_active = true AND id <> $1;`,
      [id],
    );
    if (remaining.rows[0].count === 0) {
      const error = new Error("At least one active delivery zone is required");
      error.statusCode = 400;
      throw error;
    }

    await client.query(`DELETE FROM delivery_zones WHERE id = $1;`, [id]);

    if (zone.is_default) {
      await client.query(
        `UPDATE delivery_zones SET is_default = true
         WHERE id = (SELECT id FROM delivery_zones WHERE is_active = true
                    ORDER BY cost ASC LIMIT 1);`,
      );
    }

    await client.query("COMMIT");
    return zone;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  listActiveZones,
  listAllZones,
  resolveZone,
  createZone,
  updateZone,
  setDefaultZone,
  removeZone,
};
