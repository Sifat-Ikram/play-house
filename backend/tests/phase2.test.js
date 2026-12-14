// Phase 2 rules: the best campaign wins, loyalty points never go below zero,
// and a registry gift never counts as bought more times than wanted.

const mockClient = { query: jest.fn(), release: jest.fn() };
const mockPool = { query: jest.fn(), connect: jest.fn(() => Promise.resolve(mockClient)) };

jest.mock("../src/config/db", () => ({ pool: mockPool }));

const promotion = require("../src/models/promotion.model");
const loyalty = require("../src/models/loyalty.model");
const registry = require("../src/models/giftRegistry.model");

beforeEach(() => {
  mockClient.query.mockReset();
  mockPool.query.mockReset();
});

describe("promotional campaigns", () => {
  test("the largest discount wins, and a first-order campaign is skipped for a returning buyer", async () => {
    mockClient.query
      .mockResolvedValueOnce({ rows: [{ count: 3 }] }) // the buyer has ordered before
      .mockResolvedValueOnce({
        rows: [
          {
            name: "New buyer 40%",
            discount_type: "percent",
            discount_value: 40,
            max_discount: null,
            audience: "new",
          },
          {
            name: "Everyone 10%",
            discount_type: "percent",
            discount_value: 10,
            max_discount: null,
            audience: "all",
          },
        ],
      });

    const best = await promotion.bestPromotion(mockClient, 2000, 7);

    expect(best.name).toBe("Everyone 10%");
    expect(best.discount).toBe(200);
  });

  test("the maximum discount caps a large percentage", async () => {
    mockClient.query
      .mockResolvedValueOnce({ rows: [{ count: 1 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            name: "Half price",
            discount_type: "percent",
            discount_value: 50,
            max_discount: 100,
            audience: "all",
          },
        ],
      });

    const best = await promotion.bestPromotion(mockClient, 2000, 7);
    expect(best.discount).toBe(100);
  });

  test("a fixed discount never goes above the subtotal", async () => {
    mockClient.query
      .mockResolvedValueOnce({ rows: [{ count: 0 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            name: "Flat 500",
            discount_type: "fixed",
            discount_value: 500,
            max_discount: null,
            audience: "new",
          },
        ],
      });

    const best = await promotion.bestPromotion(mockClient, 300, 7);
    expect(best.discount).toBe(300);
  });
});

describe("loyalty points", () => {
  test("redemption is capped by the points held and by the subtotal", async () => {
    mockClient.query
      .mockResolvedValueOnce({ rows: [] }) // account already exists (INSERT)
      .mockResolvedValueOnce({ rows: [{ points: 200 }] }) // existing account (SELECT)
      .mockResolvedValueOnce({ rows: [{ points: 200 }] }) // locked account
      .mockResolvedValueOnce({}) // points taken
      .mockResolvedValueOnce({}); // history row

    const result = await loyalty.redeem(mockClient, 7, 500, 150);

    expect(result.points).toBe(150);
    expect(result.discount).toBe(150);
    const update = mockClient.query.mock.calls.find(([sql]) =>
      String(sql).includes("SET points = points - $1"),
    );
    expect(update[1]).toEqual([150, 7]);
  });

  test("no points are taken when the customer asks for zero", async () => {
    const result = await loyalty.redeem(mockClient, 7, 0, 1000);
    expect(result).toEqual({ points: 0, discount: 0 });
    expect(mockClient.query).not.toHaveBeenCalled();
  });
});

describe("gift registry", () => {
  test("a gift is never marked bought more times than wanted", async () => {
    mockPool.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 4,
            registry_id: 2,
            quantity_wanted: 2,
            quantity_purchased: 1,
            is_public: true,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ id: 4, quantity_purchased: 2 }] });

    const row = await registry.markPurchased("ayaan-birthday", 4, "A friend");

    const update = mockPool.query.mock.calls[1];
    expect(String(update[0])).toContain("LEAST(quantity_purchased + 1, quantity_wanted)");
    expect(row.quantity_purchased).toBe(2);
  });

  test("a private registry cannot be marked", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [{ id: 4, quantity_wanted: 2, quantity_purchased: 0, is_public: false }],
    });

    await expect(
      registry.markPurchased("private-list", 4, "A friend"),
    ).rejects.toThrow("private");
  });
});
