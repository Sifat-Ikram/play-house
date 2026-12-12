process.env.BKASH_NUMBER = "01700000000";

jest.mock("../src/models/payment.model", () => ({
  submitManualPayment: jest.fn(),
  getOrderForAccess: jest.fn(),
  beginCardPayment: jest.fn(),
}));

jest.mock("../src/services/notification.service", () => ({
  notifyPaymentSubmitted: jest.fn(),
  notifyPaymentVerified: jest.fn(),
  notifyRefund: jest.fn(),
  isSmsConfigured: jest.fn(() => false),
  sendSms: jest.fn(),
  sendEmail: jest.fn(),
}));

jest.mock("../src/services/sslcommerz.service", () => ({
  isConfigured: jest.fn(() => false),
  createSession: jest.fn(),
  validate: jest.fn(),
}));

const model = require("../src/models/payment.model");
const sslcommerz = require("../src/services/sslcommerz.service");
const notifications = require("../src/services/notification.service");
const service = require("../src/services/payment.service");

const valid = {
  order_id: 12,
  method: "bkash",
  sender_number: "01711111111",
  transaction_id: "8n7a6c5d4e",
};

beforeEach(() => jest.clearAllMocks());

describe("manual payment submission", () => {
  test("normalizes the TrxID and forwards the verified inputs", async () => {
    model.submitManualPayment.mockResolvedValue({
      order: { id: 12 },
      transaction: { transaction_id: "8N7A6C5D4E" },
    });

    await service.submitManualPayment(valid, { id: 4 });

    expect(model.submitManualPayment).toHaveBeenCalledWith({
      orderId: 12,
      method: "bkash",
      senderNumber: "01711111111",
      transactionId: "8N7A6C5D4E",
      userId: 4,
      phone: "",
    });
    expect(notifications.notifyPaymentSubmitted).toHaveBeenCalled();
  });

  test("rejects a card method on the manual endpoint", async () => {
    await expect(
      service.submitManualPayment({ ...valid, method: "card" }),
    ).rejects.toThrow(/bKash or Nagad/);
    expect(model.submitManualPayment).not.toHaveBeenCalled();
  });

  test("rejects an invalid TrxID before touching the database", async () => {
    await expect(
      service.submitManualPayment({ ...valid, transaction_id: "abc" }),
    ).rejects.toThrow(/transaction ID/i);
    expect(model.submitManualPayment).not.toHaveBeenCalled();
  });

  test("rejects an invalid sender number", async () => {
    await expect(
      service.submitManualPayment({ ...valid, sender_number: "12345" }),
    ).rejects.toThrow(/number you paid from/i);
  });

  test("rejects an unknown order id", async () => {
    await expect(
      service.submitManualPayment({ ...valid, order_id: "abc" }),
    ).rejects.toThrow(/valid order/i);
  });
});

describe("card payments", () => {
  test("start a mock session when SSLCommerz credentials are missing", async () => {
    sslcommerz.isConfigured.mockReturnValue(false);
    model.getOrderForAccess.mockResolvedValue({
      id: 12,
      total: 250,
      payment_method: "card",
      payment_status: "unpaid",
    });
    model.beginCardPayment.mockResolvedValue({});

    const result = await service.startCardPayment(
      { order_id: 12, phone: "01711111111" },
      null,
      "https://api.example.com/api/payments/sslcommerz",
    );

    expect(result.gateway).toBe("mock");
    expect(result.gateway_url).toContain(
      `https://api.example.com/api/payments/mock/checkout?tran_id=${result.transaction_ref}`,
    );
    expect(result.gateway_url).toMatch(/[?&]p=[^&]+&sig=[0-9a-f]{64}$/);
    expect(model.beginCardPayment).toHaveBeenCalledWith({
      order: expect.objectContaining({ id: 12 }),
      gatewayTxnId: result.transaction_ref,
    });
  });

  test("do not start a session for an order that is already paid", async () => {
    model.getOrderForAccess.mockResolvedValue({
      id: 12,
      total: 250,
      payment_method: "card",
      payment_status: "paid",
    });

    await expect(
      service.startCardPayment(
        { order_id: 12, phone: "01711111111" },
        null,
        "https://api.example.com/api/payments/sslcommerz",
      ),
    ).rejects.toThrow(/already paid/);
    expect(model.beginCardPayment).not.toHaveBeenCalled();
  });
});

describe("payment windows", () => {
  const {
    paymentWindowMinutes,
    paymentMethodDetails,
  } = require("../src/constants/payment");

  test("card and mobile wallets have a deadline, cash on delivery does not", () => {
    expect(paymentWindowMinutes("card")).toBe(30);
    expect(paymentWindowMinutes("bkash")).toBe(24 * 60);
    expect(paymentWindowMinutes("nagad")).toBe(24 * 60);
    expect(paymentWindowMinutes("cod")).toBeNull();
  });

  test("the storefront receives the window for every prepaid method", () => {
    const methods = paymentMethodDetails();
    methods
      .filter((m) => m.id !== "cod")
      .forEach((m) => expect(m.pay_before_minutes).toBeGreaterThan(0));
  });
});

describe("mock card gateway", () => {
  const mock = require("../src/services/mockPayment.service");

  const newSession = async (order = { id: 7, total: 99 }) => {
    const tranId = `TX${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const url = await mock.createSession({
      order,
      gatewayTxnId: tranId,
      callbackBase: "http://localhost:5000/api/payments/sslcommerz",
    });
    const query = new URL(url).searchParams;
    return {
      url,
      tranId,
      body: {
        tran_id: tranId,
        p: query.get("p"),
        sig: query.get("sig"),
      },
    };
  };

  test("is available while no credentials are set", () => {
    expect(mock.isConfigured()).toBe(true);
  });

  test("carries the session in the signed URL, with no server memory", async () => {
    const session = await newSession();

    expect(session.url).toContain("/api/payments/mock/checkout?tran_id=");
    expect(mock.readSession(session.body)).toEqual({
      tranId: session.tranId,
      orderId: 7,
      amount: 99,
    });

    // A changed amount or a changed signature must open nothing.
    expect(
      mock.readSession({ ...session.body, sig: "0".repeat(64) }),
    ).toBeNull();
    expect(
      mock.readSession({
        ...session.body,
        p: Buffer.from(
          JSON.stringify({ t: session.tranId, o: 7, a: 1, i: Date.now() }),
        ).toString("base64url"),
      }),
    ).toBeNull();
  });

  test("validates only a signed approval", async () => {
    const session = await newSession();

    expect((await mock.validate(mock.valIdFor(session.tranId))).status).toBe(
      "VALID",
    );
    expect((await mock.validate("MOCK-does-not-exist")).status).toBe(
      "INVALID",
    );
    expect(
      (
        await mock.validate(
          `MOCK.${session.tranId}.${"0".repeat(64)}`,
        )
      ).status,
    ).toBe("INVALID");
  });

  test("expires a session after its window", async () => {
    const session = await newSession();
    const now = Date.now();
    const spy = jest
      .spyOn(Date, "now")
      .mockReturnValue(now + mock.SESSION_TTL_MS + 1000);

    expect(mock.readSession(session.body)).toBeNull();

    spy.mockRestore();
    expect(mock.readSession(session.body)).not.toBeNull();
  });
});
