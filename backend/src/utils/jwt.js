const jwt = require("jsonwebtoken");
const env = require("../config/env");

const ACCESS_SECRET = env.jwt.accessSecret;
const REFRESH_SECRET = env.jwt.refreshSecret;

const ACCESS_EXPIRES_IN = env.jwt.accessExpiresIn;
const REFRESH_EXPIRES_IN = env.jwt.refreshExpiresIn;
const REFRESH_EXPIRES_MS = env.jwt.refreshExpiresMs;

const generateToken = (payload) => {
  return jwt.sign(payload, ACCESS_SECRET, {
    expiresIn: env.jwtExpiresIn,
  });
};

const verifyToken = (token) => {
  return jwt.verify(token, ACCESS_SECRET);
};

const generateAccessToken = (payload) => {
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRES_IN });
};

const generateRefreshToken = (payload) => {
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES_IN });
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, ACCESS_SECRET);
};

const verifyRefreshToken = (token) => {
  return jwt.verify(token, REFRESH_SECRET);
};

// Short-lived proof that a guest verified an order with an OTP.
const generateTrackingToken = ({ orderId }) => {
  return jwt.sign({ order_id: orderId, scope: "order_tracking" }, ACCESS_SECRET, {
    expiresIn: "30m",
  });
};

const verifyTrackingToken = (token) => {
  const decoded = jwt.verify(token, ACCESS_SECRET);
  if (decoded.scope !== "order_tracking") {
    throw new Error("Invalid tracking token");
  }
  return decoded;
};

module.exports = {
  generateToken,
  verifyToken,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  generateTrackingToken,
  verifyTrackingToken,
  ACCESS_EXPIRES_IN,
  REFRESH_EXPIRES_MS,
};
