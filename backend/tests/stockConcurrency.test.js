// Two shoppers buy the same toy at the same time. The row lock and the
// conditional stock update make sure only one order is committed and the
// stock is never deducted twice.

jest.mock("../src/models/deliveryZone.model", () => ({
  resolveZone: jest.fn(async () => ({ code: "INSIDE_DHAKA", cost: "60.00" })),
}));

jest.mock("../src/models/platform.model", () => ({
  getSettings: jest.fn(async () => ({ vat_rate: 0, gift_wrap_fee: 0 })),
  giftWrapFee: jest.fn(async () => 0),
  applyCoupon: jest.fn(),
  markCouponUsed: jest.fn(),
}));

const mockDb = { pool: { connect: jest.fn(), query: jest.fn() } };
jest.mock("../src/config/db", () => mockDb);

const { createOrder } = require("../src/models/order.model");

const makeClient = (stockSeen, updateRowCount = 1) => {
  const queries = [];
  const client = {
    release: jest.fn(),
    queries,
    query: jest.fn(async (sql) => {
      const text = String(sql);
      queries.push(text);

      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return {};
      }
      if (text.includes("FROM cart_items")) {
        return {
          rows: [
            {
              cart_item_id: 1,
              inventory_id: 9,
              quantity: 3,
              selling_price: 500,
              stock_quantity: stockSeen,
              mark_unavailable: false,
              product_name: "Building Blocks",
            },
          ],
        };
      }
      if (text.includes("INSERT INTO orders")) {
        return { rows: [{ id: 501, total: 1560 }] };
      }
      if (text.includes("INSERT INTO order_items")) return {};
      if (text.includes("UPDATE inventory")) return { rowCount: updateRowCount };
      if (text.includes("DELETE FROM cart_items")) return {};
      return { rows: [] };
    }),
  };
  return client;
};

const order = (token) => ({
  cart_token: token,
  name: "Shopper",
  email: "shopper@example.com",
  phone: "01711111111",
  shipping_address: "House 1",
  city: "Dhaka",
});

const count = (client, text) =>
  client.queries.filter((sql) => sql.includes(text)).length;

beforeEach(() => mockDb.pool.connect.mockReset());

describe("concurrent checkout on the last units", () => {
  test("the second buyer is refused after the first order takes the stock", async () => {
    // Buyer A locks the row and sees 5 units. Buyer B waits, then reads 2.
    const first = makeClient(5);
    const second = makeClient(2);
    mockDb.pool.connect
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);

    const [a, b] = await Promise.allSettled([
      createOrder(order("token-a")),
      createOrder(order("token-b")),
    ]);

    expect(a.status).toBe("fulfilled");
    expect(b.status).toBe("rejected");
    expect(b.reason.message).toMatch(/Insufficient stock/);

    // Only the first order commits. The second rolls back with no stock change.
    expect(count(first, "COMMIT")).toBe(1);
    expect(count(second, "COMMIT")).toBe(0);
    expect(count(second, "ROLLBACK")).toBe(1);
    expect(count(second, "UPDATE inventory")).toBe(0);
  });

  test("no double deduction when the guarded update returns no row", async () => {
    // The pre-check passes for both, but the database refuses the second
    // deduction because the stock is gone. It must roll back, not commit.
    const first = makeClient(4, 1);
    const second = makeClient(4, 0);
    mockDb.pool.connect
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);

    const [a, b] = await Promise.allSettled([
      createOrder(order("token-c")),
      createOrder(order("token-d")),
    ]);

    expect(a.status).toBe("fulfilled");
    expect(b.status).toBe("rejected");
    expect(b.reason.message).toMatch(/Insufficient stock/);

    expect(count(first, "COMMIT")).toBe(1);
    expect(count(second, "COMMIT")).toBe(0);
    expect(count(second, "ROLLBACK")).toBe(1);
    // One update per item, never a second write for the failed order.
    expect(count(first, "UPDATE inventory")).toBe(1);
    expect(count(second, "UPDATE inventory")).toBe(1);
  });

  test("the stock read takes a row lock and wraps the order in one transaction", async () => {
    const client = makeClient(5);
    mockDb.pool.connect.mockResolvedValueOnce(client);

    await createOrder(order("token-e"));

    const read = client.queries.find((sql) => sql.includes("FROM cart_items"));
    expect(read).toMatch(/FOR UPDATE OF inv/);
    expect(count(client, "BEGIN")).toBe(1);
    expect(count(client, "COMMIT")).toBe(1);
  });
});
