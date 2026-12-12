const express = require("express");
const router = express.Router();

const storefrontController = require("../controllers/storefront.controller");

router.get("/config", storefrontController.getConfig);

module.exports = router;
