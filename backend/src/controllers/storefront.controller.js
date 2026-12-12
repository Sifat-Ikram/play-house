const storefrontService = require("../services/storefront.service");

const getConfig = async (req, res) => {
  try {
    const config = await storefrontService.getStorefrontConfig();
    return res.status(200).json({ success: true, data: config });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Could not load storefront configuration",
    });
  }
};

module.exports = { getConfig };
