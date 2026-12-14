process.env.VAT_RATE = "5";

const mockClient = { query: jest.fn(), release: jest.fn() };
jest.mock("../src/config/db", () => ({
  pool: {
    connect: jest.fn(() => Promise.resolve(mockClient)),
    query: jest.fn(),
  },
}));

const { createOrder } = require("../src/models/order.model");

const base = {
  cart_token: "t",
  name: "A",
  email: "a@example.com",
  phone: "01711111111",
  shipping_address: "x",
  city: "Dhaka",
};
const item = (o = {}) => ({
  cart_item_id: 1,
  inventory_id: 9,
  quantity: 2,
  selling_price: 500,
  stock_quantity: 5,
  mark_unavailable: false,
  product_name: "Toy",
  ...o,
});
const zone = (o = {}) => ({
  code: "INSIDE_DHAKA",
  label_en: "Inside Dhaka",
  cities: ["Dhaka"],
  cost: "60.00",
  is_default: false,
  ...o,
});

beforeEach(() => mockClient.query.mockReset());

describe("server-side pricing", () => {
  test("uses the matched delivery zone and applies VAT from config", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [item()] }) // cart items
      .mockResolvedValueOnce({ rows: [zone(), zone({ code: "OUTSIDE_DHAKA", cities: [], cost: "120.00", is_default: true })] })
      .mockResolvedValueOnce({ rows: [{ vat_rate: "5", gift_wrap_fee: 0 }] }) // store settings
      .mockResolvedValueOnce({ rows: [] }) // active promotions
      .mockResolvedValueOnce({ rows: [{ id: 1 }] }) // order insert
      .mockResolvedValueOnce({}) // order items insert
      .mockResolvedValueOnce({ rowCount: 1 }) // stock update
      .mockResolvedValueOnce({}) // cart cleanup
      .mockResolvedValueOnce({}); // COMMIT

    await createOrder(base, {});

    const insertCall = mockClient.query.mock.calls.find(([sql]) =>
      sql.includes("INSERT INTO orders"),
    );

    // subtotal 1000, shipping 60, VAT 5% = 50, total 1110
    const params = insertCall[1];
    expect(params).toEqual(
      expect.arrayContaining([1000, 60, 5, 50, 1110]),
    );
    expect(params).toContain("INSIDE_DHAKA");
  });

  test("unmatched city falls back to the default zone", async () => {
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [item({ city: "Nowhere" })] })
      .mockResolvedValueOnce({ rows: [zone()] })
      .mockResolvedValueOnce({ rows: [{ vat_rate: "5", gift_wrap_fee: 0 }] }) // store settings
      .mockResolvedValueOnce({ rows: [] }) // active promotions
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});

    await createOrder(base, {});

    const insertCall = mockClient.query.mock.calls.find(([sql]) =>
      sql.includes("INSERT INTO orders"),
    );
    expect(insertCall[1]).toContain("INSIDE_DHAKA");
  });
});

describe("createOrder", () => {
  test("rejects an empty cart and rolls back", async () => {
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [] });
    await expect(createOrder(base)).rejects.toThrow("Your cart is empty");
    expect(mockClient.query).toHaveBeenCalledWith("ROLLBACK");
  });

  test("rejects insufficient stock", async () => {
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [item({ stock_quantity: 1 })] });
    await expect(createOrder(base)).rejects.toThrow(/Insufficient stock/);
  });

  test("rejects unavailable products", async () => {
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [item({ mark_unavailable: true })] });
    await expect(createOrder(base)).rejects.toThrow(/unavailable/);
  });
});
