const model = require("../models/orderTracking.model");
const env = require("../config/env");
const { verifyTrackingToken } = require("../utils/jwt");

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const trackGuest = async (req, res) => {
  try {
    const { order_id, phone, token } = req.body;
    const payload = await model.getPayload(order_id);

    if (!payload) {
      return res
        .status(404)
        .json({ success: false, message: "No order found with these details" });
    }

    // A verified OTP token is enough on its own.
    let verified = false;
    if (token) {
      try {
        const decoded = verifyTrackingToken(token);
        verified = Number(decoded.order_id) === Number(order_id);
      } catch (error) {
        verified = false;
      }
      if (!verified) {
        return res.status(401).json({
          success: false,
          message: "This verification code has expired. Please request a new one.",
        });
      }
    } else {
      if (!phone || model.normPhone(payload.phone) !== model.normPhone(phone)) {
        return res.status(404).json({
          success: false,
          message: "No order found with these details",
        });
      }

      if (env.notifications.trackOtpRequired) {
        return res.status(401).json({
          success: false,
          code: "OTP_REQUIRED",
          message: "Verify this order with a one-time code",
          data: { order_id: payload.id },
        });
      }

      verified = true;
    }

    return res
      .status(200)
      .json({ success: true, data: { ...payload, can_return: false } });
  } catch (error) {
    return fail(res, error);
  }
};

const trackMine = async (req, res) => {
  try {
    const payload = await model.getPayload(req.params.id);
    if (!payload || payload.user_id !== req.user.id) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });
    }
    return res.status(200).json({ success: true, data: payload });
  } catch (error) {
    return fail(res, error);
  }
};

const requestReturn = async (req, res) => {
  try {
    await model.createReturn(
      req.params.id,
      req.user.id,
      req.body.reason,
      req.body.note,
    );
    return res.status(201).json({ success: true, message: "Return requested" });
  } catch (error) {
    return fail(res, error);
  }
};

module.exports = { trackGuest, trackMine, requestReturn };
