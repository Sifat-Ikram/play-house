// Purchase orders: stock only changes when goods are received, and goods can
// never be received twice for the same line.

const mockClient = { query: jest.fn(), release: jest.fn() };
const mockDb = {
  pool: { connect: jest.fn(() => Promise.resolve(mockClient)), query: jest.fn() },
};
jest.mock("../src/config/db", () => mockDb);

const {
  createPurchaseOrder,
  receivePurchaseOrder,
  cleanItems,
} = require("../src/models/purchaseOrder.model");
const { clean: cleanSupplier } = require("../src/models/supplier.model");

const count = (text) =>
  mockClient.query.mock.calls.filter(([sql]) => String(sql).includes(text))
    .length;

const calls = (text) =>
  mockClient.query.mock.calls.filter(([sql]) => String(sql).includes(text));

beforeEach(() => mockClient.query.mockReset());

describe("purchase order creation", () => {
  test("refuses an order with no lines", async () => {
    await expect(
      createPurchaseOrder({ supplier_id: 1, items: [] }),
    ).rejects.toThrow("Add at least one product");
    expect(mockClient.query).not.toHaveBeenCalled();
  });

  test("refuses the same variant twice", () => {
    expect(() =>
      cleanItems([
        { inventory_id: 4, quantity_ordered: 2, unit_cost: 10 },
        { inventory_id: 4, quantity_ordered: 1, unit_cost: 10 },
      ]),
    ).toThrow("listed twice");
  });

  test("saves the order total and does not touch stock", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 3 }] }) // supplier
      .mockResolvedValueOnce({ rows: [{ id: 9 }, { id: 10 }] }) // variants
      .mockResolvedValueOnce({ rows: [{ id: 55 }] }) // insert order
      .mockResolvedValueOnce({}) // insert line 1
      .mockResolvedValueOnce({}) // insert line 2
      .mockResolvedValueOnce({}); // COMMIT

    await createPurchaseOrder(
      {
        supplier_id: 3,
        items: [
          { inventory_id: 9, quantity_ordered: 2, unit_cost: 1500 },
          { inventory_id: 10, quantity_ordered: 1, unit_cost: 500 },
        ],
      },
      7,
    );

    const insert = calls("INSERT INTO purchase_orders")[0];
    expect(insert[1]).toContain(3500);
    expect(count("UPDATE inventory")).toBe(0);
    expect(count("COMMIT")).toBe(1);
  });
});

describe("receiving goods", () => {
  const order = (status = "ordered") => ({
    rows: [{ id: 55, status, reference: "INV-1" }],
  });

  test("partial delivery adds stock once and marks the order partial", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce(order()) // lock order
      .mockResolvedValueOnce({
        rows: [
          { id: 1, inventory_id: 9, quantity_ordered: 5, quantity_received: 0 },
          { id: 2, inventory_id: 10, quantity_ordered: 2, quantity_received: 2 },
        ],
      }) // lock lines
      .mockResolvedValueOnce({}) // update line
      .mockResolvedValueOnce({ rowCount: 1 }) // stock +
      .mockResolvedValueOnce({}) // stock movement
      .mockResolvedValueOnce({ rows: [{ id: 55, status: "partial" }] }) // update order
      .mockResolvedValueOnce({}); // COMMIT

    const result = await receivePurchaseOrder(55, [{ item_id: 1, quantity: 3 }], 7);

    expect(result.status).toBe("partial");
    expect(count("UPDATE inventory")).toBe(1);
    expect(count("INSERT INTO stock_movements")).toBe(1);
    const update = calls("UPDATE purchase_orders")[0];
    expect(update[1][0]).toBe("partial");
  });

  test("the last delivery marks the order received", async () => {
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce(order("partial"))
      .mockResolvedValueOnce({
        rows: [{ id: 1, inventory_id: 9, quantity_ordered: 5, quantity_received: 2 }],
      })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ id: 55, status: "received" }] })
      .mockResolvedValueOnce({});

    const result = await receivePurchaseOrder(55, [{ item_id: 1, quantity: 3 }], 7);

    expect(result.status).toBe("received");
    expect(count("UPDATE inventory")).toBe(1);
  });

  test("refuses to receive more than ordered and rolls back", async () => {
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce(order())
      .mockResolvedValueOnce({
        rows: [{ id: 1, inventory_id: 9, quantity_ordered: 5, quantity_received: 4 }],
      })
      .mockResolvedValueOnce({}); // ROLLBACK

    await expect(
      receivePurchaseOrder(55, [{ item_id: 1, quantity: 2 }], 7),
    ).rejects.toThrow("only 1 left");

    expect(count("ROLLBACK")).toBe(1);
    expect(count("UPDATE inventory")).toBe(0);
  });

  test("a received order cannot be received again", async () => {
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce(order("received"))
      .mockResolvedValueOnce({});

    await expect(
      receivePurchaseOrder(55, [{ item_id: 1, quantity: 1 }], 7),
    ).rejects.toThrow("already received");
  });

  test("an empty receipt is refused before any database work", async () => {
    await expect(receivePurchaseOrder(55, [], 7)).rejects.toThrow(
      "Enter the quantity",
    );
    expect(mockClient.query).not.toHaveBeenCalled();
  });
});

describe("supplier details", () => {
  test("a supplier needs a name", () => {
    expect(() => cleanSupplier({ name: "  " })).toThrow("name is required");
  });

  test("a bad email is refused", () => {
    expect(() => cleanSupplier({ name: "Toy Traders", email: "nope" })).toThrow(
      "valid supplier email",
    );
  });

  test("a negative lead time is refused", () => {
    expect(() =>
      cleanSupplier({ name: "Toy Traders", lead_time_days: -2 }),
    ).toThrow("zero or more days");
  });

  test("normal values pass through trimmed", () => {
    const out = cleanSupplier({
      name: "  Toy Traders ",
      email: " sales@example.com ",
      status: "inactive",
    });
    expect(out.name).toBe("Toy Traders");
    expect(out.email).toBe("sales@example.com");
    expect(out.status).toBe("inactive");
  });
});
