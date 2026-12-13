jest.mock("../src/config/db", () => ({
  pool: { query: jest.fn(), connect: jest.fn() },
}));

const { can } = require("../src/middleware/admin.middleware");

describe("role permissions", () => {
  test("admin can do everything", () => {
    expect(can("admin", "orders:write")).toBe(true);
    expect(can("admin", "*")).toBe(true);
  });
  test("staff can manage orders but not admin-only actions", () => {
    expect(can("staff", "orders:write")).toBe(true);
    expect(can("staff", "*")).toBe(false);
  });
  test("viewer is read-only", () => {
    expect(can("viewer", "read")).toBe(true);
    expect(can("viewer", "orders:write")).toBe(false);
    expect(can("viewer", "catalog:write")).toBe(false);
  });
  test("unknown role gets nothing", () => {
    expect(can("hacker", "read")).toBe(false);
  });
  test("custom permissions replace the role defaults", () => {
    expect(can("staff", "orders:write", ["read"])).toBe(false);
    expect(can("staff", "read", ["read"])).toBe(true);
  });
  test("custom permissions can add payments access", () => {
    expect(can("staff", "payments:write", ["payments:write"])).toBe(true);
  });
  test("no custom permissions keeps the role defaults", () => {
    expect(can("staff", "orders:write", null)).toBe(true);
    expect(can("staff", "orders:write", undefined)).toBe(true);
  });
  test("unknown permission names are ignored", () => {
    expect(can("staff", "orders:write", ["hacker:all"])).toBe(false);
  });
});
