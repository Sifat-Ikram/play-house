const { pool } = require("../config/db");

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// How each number is built:
// revenue      = sum of (quantity x unit price) on lines of orders that were
//                not cancelled, returned or refunded
// product_cost = sum of (quantity x buying price) on the same lines
// discounts    = order discount amounts on those orders
// shipping     = shipping amounts on those orders
// vat          = VAT amounts on those orders
// refunds      = refund records created in the period
// expenses     = expense records dated in the period
// gross_profit = revenue - product_cost
// net_profit   = gross_profit - refunds - expenses
// Shipping and VAT are listed apart because they are not shop income.
const summary = async (from, to) => {
  const start = from || "1970-01-01";
  const end = to || "2999-12-31";

  const sales = await pool.query(
    `SELECT COUNT(DISTINCT o.id)::int AS orders,
            COALESCE(SUM(oi.quantity), 0)::int AS units,
            COALESCE(SUM(oi.quantity * oi.unit_price), 0)::float AS revenue,
            COALESCE(SUM(oi.quantity * inv.buying_price), 0)::float AS product_cost
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN inventory inv ON inv.id = oi.inventory_id
     WHERE o.status NOT IN ('cancelled', 'returned', 'refunded')
       AND o.created_at::date BETWEEN $1::date AND $2::date;`,
    [start, end],
  );

  const orderExtras = await pool.query(
    `SELECT COALESCE(SUM(discount_amount), 0)::float AS discounts,
            COALESCE(SUM(shipping_cost), 0)::float AS shipping,
            COALESCE(SUM(vat_amount), 0)::float AS vat
     FROM orders
     WHERE status NOT IN ('cancelled', 'returned', 'refunded')
       AND created_at::date BETWEEN $1::date AND $2::date;`,
    [start, end],
  );

  const refunds = await pool.query(
    `SELECT COALESCE(SUM(amount), 0)::float AS refunds
     FROM payment_refunds
     WHERE created_at::date BETWEEN $1::date AND $2::date;`,
    [start, end],
  );

  const expenses = await pool.query(
    `SELECT COALESCE(SUM(amount), 0)::float AS expenses
     FROM expenses
     WHERE spent_at BETWEEN $1::date AND $2::date;`,
    [start, end],
  );

  const row = sales.rows[0] || {};
  const revenue = round2(row.revenue || 0);
  const productCost = round2(row.product_cost || 0);
  const grossProfit = round2(revenue - productCost);
  const refundTotal = round2(refunds.rows[0]?.refunds || 0);
  const expenseTotal = round2(expenses.rows[0]?.expenses || 0);

  return {
    from: start,
    to: end,
    orders: row.orders || 0,
    units: row.units || 0,
    revenue,
    product_cost: productCost,
    discounts: round2(orderExtras.rows[0]?.discounts || 0),
    shipping: round2(orderExtras.rows[0]?.shipping || 0),
    vat: round2(orderExtras.rows[0]?.vat || 0),
    refunds: refundTotal,
    expenses: expenseTotal,
    gross_profit: grossProfit,
    net_profit: round2(grossProfit - refundTotal - expenseTotal),
  };
};

const expensesByCategory = async (from, to) => {
  const result = await pool.query(
    `SELECT COALESCE(c.name, 'Uncategorised') AS category,
            COALESCE(SUM(e.amount), 0)::float AS total
     FROM expenses e
     LEFT JOIN expense_categories c ON c.id = e.category_id
     WHERE e.spent_at BETWEEN $1::date AND $2::date
     GROUP BY COALESCE(c.name, 'Uncategorised')
     ORDER BY total DESC;`,
    [from || "1970-01-01", to || "2999-12-31"],
  );
  return result.rows;
};

module.exports = { summary, expensesByCategory };
