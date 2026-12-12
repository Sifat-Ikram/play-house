const service = require("../services/otp.service");

const fail = (res, error) =>
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode ? error.message : "Something went wrong",
  });

const requestOtp = async (req, res) => {
  try {
    const data = await service.requestTrackingOtp(req.body);
    return res.status(201).json({
      success: true,
      message: "Verification code sent",
      data,
    });
  } catch (error) {
    return fail(res, error);
  }
};

const verifyOtp = async (req, res) => {
  try {
    const data = await service.verifyTrackingOtp(req.body);
    return res.status(200).json({
      success: true,
      message: "Verified",
      data,
    });
  } catch (error) {
    return fail(res, error);
  }
};

module.exports = { requestOtp, verifyOtp };
