const courierService = require("../services/courier.service");

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const status = (req, res) => res.status(200).json({ success: true, data: courierService.status() });

const dispatch = async (req, res) => {
  try {
    const data = await courierService.dispatch(req.params.id);
    return res.status(200).json({
      success: true,
      message: "Order sent to Steadfast",
      data,
    });
  } catch (error) {
    return fail(res, error);
  }
};

const sync = async (req, res) => {
  try {
    const data = await courierService.sync(req.params.id);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return fail(res, error);
  }
};

module.exports = { status, dispatch, sync };
