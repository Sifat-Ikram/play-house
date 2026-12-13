const productListingModel = require("../models/productListing.model");

const getProductListing = async (queryParams) => {
  const {
    brand,
    category,
    interest,
    occasion,
    minAge,
    maxAge,
    search,
    wholesale,
  } = queryParams;

  const filters = {
    brand: brand || null,
    category: category || null,
    interest: interest || null,
    occasion: occasion || null,
    minAge: minAge !== undefined ? minAge : null,
    maxAge: maxAge !== undefined ? maxAge : null,
    search: search || null,
    wholesale: wholesale || null,
  };

  return await productListingModel.getProductListing(filters);
};

module.exports = {
  getProductListing,
};
