// Email template rendering: admin text, placeholder values, safe escaping,
// preview and the built-in fallback when no active template exists.

jest.mock("../src/config/db", () => ({
  pool: { query: jest.fn() },
}));

const { pool } = require("../src/config/db");
const {
  renderCustom,
  renderTemplate,
  previewTemplate,
  KNOWN_KEYS,
} = require("../src/services/emailTemplate.service");

beforeEach(() => pool.query.mockReset());

describe("renderCustom", () => {
  test("fills placeholders from the order values", () => {
    const out = renderCustom(
      "order_placed",
      "Order #{{order_id}} for {{customer_name}}",
      "<p>Total {{order_total}}</p>",
      {
        order: { id: 77, name: "Rafi", total: 1500 },
      },
    );

    expect(out.subject).toBe("Order #77 for Rafi");
    expect(out.html).toContain("BDT");
    expect(out.html).toContain("1,500");
  });

  test("escapes HTML inside values so a name cannot inject markup", () => {
    const out = renderCustom("order_placed", "", "{{customer_name}}", {
      order: { name: "<script>alert(1)</script>" },
    });

    expect(out.html).not.toContain("<script>");
    expect(out.html).toContain("&lt;script&gt;");
  });

  test("keeps an unknown placeholder instead of dropping it", () => {
    const out = renderCustom("order_placed", "", "Hi {{unknown_word}}", {});
    expect(out.html).toBe("Hi {{unknown_word}}");
  });

  test("fills the password reset and support ticket words", () => {
    const reset = renderCustom("password_reset", "", "{{reset_link}}", {
      resetLink: "https://shop.example/reset?token=abc",
    });
    expect(reset.html).toContain("https://shop.example/reset?token=abc");

    const ticket = renderCustom(
      "support_ticket",
      "{{ticket_subject}} is {{ticket_status}}",
      "{{ticket_reply}}",
      { ticket: { subject: "Late parcel", status: "resolved", admin_reply: "Sent" } },
    );
    expect(ticket.subject).toBe("Late parcel is resolved");
    expect(ticket.html).toBe("Sent");
  });
});

describe("renderTemplate", () => {
  test("uses the admin text when the template is active", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ subject: "Custom {{order_id}}", body_html: "<p>Custom</p>" }],
    });

    const out = await renderTemplate("order_placed", "Built in", "<p>Built</p>", {
      order: { id: 5 },
    });

    expect(out.subject).toBe("Custom 5");
    expect(out.html).toBe("<p>Custom</p>");
  });

  test("falls back to built-in text when no active row exists", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const out = await renderTemplate("order_placed", "Built in", "<p>Built</p>", {});

    expect(out).toEqual({ subject: "Built in", html: "<p>Built</p>" });
  });

  test("falls back when the table does not exist yet", async () => {
    const missingTable = new Error("relation does not exist");
    missingTable.code = "42P01";
    pool.query.mockRejectedValueOnce(missingTable);

    const out = await renderTemplate("password_reset", "Built in", "<p>Built</p>", {});

    expect(out).toEqual({ subject: "Built in", html: "<p>Built</p>" });
  });
});

describe("previewTemplate", () => {
  test("renders sample values without reading the database", () => {
    const out = previewTemplate("order_shipped", {
      subject: "Order #{{order_id}} is on the way",
      body_html: "<p>Hi {{customer_name}}</p>",
    });

    expect(pool.query).not.toHaveBeenCalled();
    expect(out.subject).toBe("Order #1042 is on the way");
    expect(out.html).toBe("<p>Hi Ayesha</p>");
  });

  test("rejects an unknown template key", () => {
    expect(() => previewTemplate("not_a_template", {})).toThrow(
      "Unknown email template",
    );
  });

  test("every order status email has a known key", () => {
    for (const key of [
      "order_placed",
      "order_confirmed",
      "order_shipped",
      "order_delivered",
      "order_cancelled",
      "password_reset",
      "support_ticket",
    ]) {
      expect(KNOWN_KEYS).toContain(key);
    }
  });
});
