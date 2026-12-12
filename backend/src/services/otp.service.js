const crypto = require("crypto");
const env = require("../config/env");
const model = require("../models/otp.model");
const { normPhone } = require("../models/orderTracking.model");
const { generateTrackingToken } = require("../utils/jwt");
const notifications = require("./notification.service");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const PURPOSE = "order_tracking";
const MAX_ATTEMPTS = 5;
const MAX_PER_WINDOW = 5;
const WINDOW_MINUTES = 15;
const RESEND_SECONDS = 60;

const hashCode = (code) =>
  crypto
    .createHmac("sha256", env.jwt.accessSecret)
    .update(String(code))
    .digest("hex");

const maskEmail = (email) => {
  const [name, domain] = String(email || "").split("@");
  if (!name || !domain) return "your email";
  return `${name.slice(0, 1)}***@${domain}`;
};

const maskPhone = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 6) return "your phone";
  return `${digits.slice(0, 4)}****${digits.slice(-2)}`;
};

const getChannel = () =>
  notifications.isSmsConfigured() ? "sms" : "email";

const sendCode = async (channel, destination, code, order) => {
  const minutes = env.notifications.otpTtlMinutes;

  if (channel === "sms") {
    await notifications.sendSms(
      destination,
      `Play House: your order #${order.id} verification code is ${code}. It expires in ${minutes} minutes.`,
    );
    return;
  }

  await notifications.sendEmail({
    to: destination,
    subject: `Your Play House verification code: ${code}`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:auto;color:#1E2B2B">
        <h2 style="margin-bottom:4px">Verify your order</h2>
        <p>Use this code to view order <b>#${order.id}</b>:</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:6px;background:#F7F3EA;border-radius:12px;padding:16px 20px;text-align:center">${code}</p>
        <p style="color:#6B7A7A">The code expires in ${minutes} minutes. If you did not request it, you can ignore this email.</p>
      </div>`,
  });
};

const resolveOrder = async (orderId, phone) => {
  const id = Number(orderId);
  if (!Number.isInteger(id) || id <= 0) throw bad("A valid order is required");

  const order = await model.getOrder(id);
  if (!order || normPhone(order.phone) !== normPhone(phone)) {
    throw bad("No order found with these details", 404);
  }
  return order;
};

const requestTrackingOtp = async ({ order_id, phone }) => {
  const order = await resolveOrder(order_id, phone);

  const recent = await model.countRecent(order.id, PURPOSE, WINDOW_MINUTES);
  if (recent >= MAX_PER_WINDOW) {
    throw bad("Too many code requests. Please try again later.", 429);
  }

  const last = await model.lastCreatedAt(order.id, PURPOSE);
  if (last && Date.now() - new Date(last).getTime() < RESEND_SECONDS * 1000) {
    throw bad("Please wait a minute before requesting another code.", 429);
  }

  const channel = getChannel();
  const destination = channel === "sms" ? order.phone : order.email;
  if (!destination) {
    throw bad(
      channel === "sms"
        ? "This order has no phone number to send a code to"
        : "This order has no email address to send a code to",
    );
  }

  const code = String(crypto.randomInt(100000, 1000000));

  const record = await model.createCode({
    orderId: order.id,
    destination,
    channel,
    purpose: PURPOSE,
    codeHash: hashCode(code),
    expiresAt: new Date(
      Date.now() + env.notifications.otpTtlMinutes * 60 * 1000,
    ),
  });

  try {
    await sendCode(channel, destination, code, order);
  } catch (error) {
    await model.deleteCode(record.id).catch(() => {});
    console.error("[otp:send]", error.message);
    throw bad("Could not send the verification code. Please try again.", 502);
  }

  return {
    channel,
    destination:
      channel === "sms" ? maskPhone(destination) : maskEmail(destination),
    expires_in: env.notifications.otpTtlMinutes * 60,
  };
};

const timingSafeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
};

const verifyTrackingOtp = async ({ order_id, phone, code }) => {
  const order = await resolveOrder(order_id, phone);

  const otp = await model.findActive(order.id, PURPOSE);
  if (!otp) {
    throw bad("No active code. Request a new verification code.");
  }

  if (otp.attempts >= MAX_ATTEMPTS) {
    await model.consume(otp.id);
    throw bad("Too many incorrect attempts. Request a new code.", 429);
  }

  const submitted = String(code || "").trim();
  if (!/^\d{6}$/.test(submitted) || !timingSafeEqual(hashCode(submitted), otp.code_hash)) {
    const attempts = await model.incrementAttempts(otp.id);
    const left = Math.max(0, MAX_ATTEMPTS - attempts);
    throw bad(
      left > 0
        ? `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`
        : "Too many incorrect attempts. Request a new code.",
      left > 0 ? 400 : 429,
    );
  }

  await model.consume(otp.id);

  return {
    token: generateTrackingToken({ orderId: order.id }),
    order_id: order.id,
    expires_in: 30 * 60,
  };
};

module.exports = { requestTrackingOtp, verifyTrackingOtp };
