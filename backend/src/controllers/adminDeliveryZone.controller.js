const zoneModel = require("../models/deliveryZone.model");

const fail = (res, error) =>
  res.status(error.statusCode || 500).json({
    success: false,
    message:
      error.code === "23505"
        ? "A zone with this code already exists"
        : error.statusCode
          ? error.message
          : "Something went wrong",
  });

const list = async (req, res) => {
  try {
    return res
      .status(200)
      .json({ success: true, data: await zoneModel.listAllZones() });
  } catch (error) {
    return fail(res, error);
  }
};

const create = async (req, res) => {
  try {
    const zone = await zoneModel.createZone(req.body);
    return res.status(201).json({ success: true, data: zone });
  } catch (error) {
    return fail(res, error);
  }
};

const update = async (req, res) => {
  try {
    const zone = await zoneModel.updateZone(req.params.id, req.body);
    if (!zone)
      return res
        .status(404)
        .json({ success: false, message: "Delivery zone not found" });
    return res.status(200).json({ success: true, data: zone });
  } catch (error) {
    return fail(res, error);
  }
};

const setDefault = async (req, res) => {
  try {
    const zone = await zoneModel.setDefaultZone(req.params.id);
    if (!zone)
      return res
        .status(404)
        .json({ success: false, message: "Delivery zone not found" });
    return res.status(200).json({ success: true, data: zone });
  } catch (error) {
    return fail(res, error);
  }
};

const remove = async (req, res) => {
  try {
    const zone = await zoneModel.removeZone(req.params.id);
    if (!zone)
      return res
        .status(404)
        .json({ success: false, message: "Delivery zone not found" });
    return res.status(200).json({ success: true, data: zone });
  } catch (error) {
    return fail(res, error);
  }
};

module.exports = { list, create, update, setDefault, remove };
