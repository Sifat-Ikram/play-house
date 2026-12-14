// Phase 3 helpers: expense rules, manual stock changes and customer notes.

const mockClient = { query: jest.fn(), release: jest.fn() };
const mockDb = {
  pool: {
    query: jest.fn(),
    connect: jest.fn(() => Promise.resolve(mockClient)),
  },
};
jest.mock("../src/config/db", () => mockDb);

const expense = require("../src/models/expense.model");
const crm = require("../src/models/crm.model");
const tools = require("../src/models/inventoryTools.model");

beforeEach(() => {
  mockDb.pool.query.mockReset();
  mockClient.query.mockReset();
});

describe("expense rules", () => {
  test("refuses zero amount", () => {
    expect(() => expense.clean({ amount: 0, description: "Box" })).toThrow(
      "amount above zero",
    );
  });

  test("refuses a missing description", () => {
    expect(() => expense.clean({ amount: 500 })).toThrow(
      "Description is required",
    );
  });

  test("refuses a wrong date format", () => {
    expect(() =>
      expense.clean({ amount: 500, description: "Box", spent_at: "14/12/2026" }),
    ).toThrow("Use a date like");
  });

  test("rounds the amount to two decimals", () => {
    const out = expense.clean({
      amount: "120.456",
      description: " Bubble wrap ",
      spent_at: "2026-12-01",
    });
    expect(out.amount).toBe(120.46);
    expect(out.description).toBe("Bubble wrap");
  });

  test("summary adds the categories and returns a total", async () => {
    mockDb.pool.query.mockResolvedValueOnce({
      rows: [
        { category: "Shipping", total: 800, count: 2 },
        { category: "Marketing", total: 200, count: 1 },
      ],
    });

    const out = await expense.summary({ from: "2026-12-01", to: "2026-12-31" });
    expect(out.total).toBe(1000);
    expect(out.by_category).toHaveLength(2);
  });
});

describe("manual stock change", () => {
  test("refuses a zero change", async () => {
    await expect(tools.adjustStock(1, 0, "test", 2)).rejects.toThrow(
      "not zero",
    );
    expect(mockClient.query).not.toHaveBeenCalled();
  });

  test("refuses to go below zero and rolls back", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 1, stock_quantity: 2 }] })
      .mockResolvedValueOnce({}); // ROLLBACK

    await expect(tools.adjustStock(1, -5, "damaged", 2)).rejects.toThrow(
      "below zero",
    );
    const rollback = mockClient.query.mock.calls.filter(
      ([sql]) => sql === "ROLLBACK",
    );
    expect(rollback).toHaveLength(1);
  });

  test("a valid change writes stock and one history row", async () => {
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ id: 1, stock_quantity: 2 }] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});

    const out = await tools.adjustStock(1, 3, "count fix", 2);

    expect(out.stock_quantity).toBe(5);
    const history = mockClient.query.mock.calls.filter(([sql]) =>
      String(sql).includes("INSERT INTO stock_movements"),
    );
    expect(history).toHaveLength(1);
    expect(history[0][1]).toEqual([1, 3, "count fix", 2]);
  });
});

describe("customer notes", () => {
  test("refuses an empty note", async () => {
    await expect(crm.addNote(5, "   ", 2)).rejects.toThrow("Write the note");
  });

  test("keeps tags trimmed and limited", async () => {
    mockDb.pool.query.mockResolvedValueOnce({
      rows: [{ id: 5, marketing_opt_in: false, customer_tags: ["a"] }],
    });

    await crm.savePreferences(5, {
      marketing_opt_in: false,
      customer_tags: ["  wholesale ", "", ...Array.from({ length: 12 }, (_, i) => `t${i}`)],
    });

    const params = mockDb.pool.query.mock.calls[0][1];
    expect(params[0]).toBe(false);
    expect(params[1][0]).toBe("wholesale");
    expect(params[1]).toHaveLength(10);
  });
});
