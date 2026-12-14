const { pool } = require("../config/db");
const platform = require("../models/platform.model");
const { renderTemplate } = require("./emailTemplate.service");
const { sendEmail } = require("./notification.service");

const money = (value) =>
  `BDT ${Number(value || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

// Find carts that have stayed still for the configured time and send one
// reminder per customer per week. A mail failure never stops the sweep.
const sweep = async () => {
  let settings = null;
  try {
    settings = await platform.getSettings();
  } catch (error) {
    if (error.code !== "42P01") throw error;
  }

  const hours = Math.max(1, Number(settings?.abandoned_cart_hours || 24));
  const storeName = settings?.store_name || "Play House";
  const storeUrl =
    process.env.STOREFRONT_URL || process.env.FRONTEND_URL || "http://localhost:3000";

  const rows = (
    await pool.query(
      `SELECT u.id AS user_id, u.name, u.email,
              COUNT(ci.id)::int AS item_count,
              COALESCE(SUM(inv.selling_price * ci.quantity), 0)::float AS cart_value
       FROM cart_items ci
       JOIN users u ON u.id = ci.user_id
       JOIN inventory inv ON inv.id = ci.inventory_id
       LEFT JOIN abandoned_cart_notices n
         ON n.user_id = u.id AND n.sent_at > NOW() - INTERVAL '7 days'
       WHERE ci.user_id IS NOT NULL
         AND u.email IS NOT NULL
         AND ci.updated_at < NOW() - ($1::int * INTERVAL '1 hour')
         AND n.id IS NULL
       GROUP BY u.id, u.name, u.email
       LIMIT 50;`,
      [hours],
    )
  ).rows;

  let sent = 0;
  let failed = 0;

  for (const row of rows) {
    const cartLink = `${storeUrl.replace(/\/+$/, "")}/checkout`;
    const { subject, html } = await renderTemplate(
      "abandoned_cart",
      `Your ${storeName} cart is still waiting`,
      `<p>Hi ${row.name || "there"},</p>
       <p>You left ${row.item_count} item(s) worth ${money(row.cart_value)} in your cart.</p>
       <p><a href="${cartLink}">Finish your order</a></p>`,
      {
        name: row.name,
        cart_value: money(row.cart_value),
        item_count: row.item_count,
        cart_link: cartLink,
      },
    );

    try {
      await sendEmail({ to: row.email, subject, html });
      await pool.query(
        `INSERT INTO abandoned_cart_notices
           (user_id, email, cart_value, item_count)
         VALUES ($1,$2,$3,$4);`,
        [row.user_id, row.email, row.cart_value, row.item_count],
      );
      sent += 1;
    } catch (error) {
      failed += 1;
    }
  }

  return { candidates: rows.length, sent, failed, hours };
};

const listRecent = async () => {
  const result = await pool.query(
    `SELECT n.id, n.user_id, n.email, n.cart_value, n.item_count, n.sent_at,
            u.name AS customer_name
     FROM abandoned_cart_notices n
     LEFT JOIN users u ON u.id = n.user_id
     ORDER BY n.sent_at DESC LIMIT 100;`,
  );
  return result.rows;
};

module.exports = { sweep, listRecent };
