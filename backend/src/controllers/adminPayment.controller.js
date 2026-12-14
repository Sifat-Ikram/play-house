const paymentModel = require("../models/payment.model");
const paymentService = require("../services/payment.service");
const lifecycleService = require("../services/paymentLifecycle.service");
const { logAudit } = require("../services/audit.service");

const fail = (res, error) =>
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode ? error.message : "Something went wrong",
  });

const ALLOWED_STATUSES = [
  "pending",
  "pending_verification",
  "paid",
  "failed",
  "cancelled",
];

const listPayments = async (req, res) => {
  try {
    const { status } = req.query;
    if (status && status !== "all" && !ALLOWED_STATUSES.includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid payment status" });
    }

    const rows = await paymentModel.listTransactions(
      status && status !== "all" ? status : null,
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    return fail(res, error);
  }
};

const verifyPayment = async (req, res) => {
  try {
    const { approved, note } = req.body;
    if (typeof approved !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "approved must be true or false",
      });
    }

    // The customer must be told why a payment was rejected.
    if (!approved && !String(note || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Give a reason when you reject a payment",
      });
    }

    const result = await paymentService.verifyPayment(
      { transactionId: req.params.id, approved, note },
      req.user.id,
    );

    await logAudit({
      req,
      action: approved ? "payment.approved" : "payment.rejected",
      targetType: "payment",
      targetId: req.params.id,
      after: { approved, note: note || null },
    });

    return res.status(200).json({
      success: true,
      message: approved ? "Payment approved" : "Payment rejected",
      data: result.transaction,
    });
  } catch (error) {
    return fail(res, error);
  }
};

const createRefund = async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Enter a refund amount greater than zero",
      });
    }

    const result = await paymentService.createRefund(
      {
        orderId: Number(req.params.id),
        amount,
        note: req.body.note,
      },
      req.user.id,
    );

    await logAudit({
      req,
      action: "refund.recorded",
      targetType: "order",
      targetId: req.params.id,
      after: { amount, note: req.body.note || null },
    });

    return res.status(201).json({
      success: true,
      message: "Refund recorded",
      data: result.refund,
    });
  } catch (error) {
    return fail(res, error);
  }
};

// Orders that still wait for money and may need a follow-up call.
const listAwaiting = async (req, res) => {
  try {
    const rows = await lifecycleService.listAwaitingPayment();
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    return fail(res, error);
  }
};

// Manual trigger for the expiry sweep. The server also runs it on a timer.
const expireNow = async (req, res) => {
  try {
    const result = await lifecycleService.expireStaleOrders();
    return res.status(200).json({
      success: true,
      message:
        result.expired === 0
          ? "No orders past their payment window"
          : `${result.expired} order(s) cancelled`,
      data: result,
    });
  } catch (error) {
    return fail(res, error);
  }
};

module.exports = {
  listPayments,
  listAwaiting,
  expireNow,
  verifyPayment,
  createRefund,
};
