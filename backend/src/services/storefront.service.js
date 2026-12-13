const env = require("../config/env");
const zoneModel = require("../models/deliveryZone.model");
const { paymentMethodDetails } = require("../constants/payment");
const platform = require("../models/platform.model");

// Single source of truth for everything checkout needs to price an order, so
// the browser never hardcodes shipping or VAT again.
const getStorefrontConfig = async () => {
  const zones = await zoneModel.listActiveZones();
  const methods = paymentMethodDetails();
  const settings = await platform.publicSettings();

  return {
    store_name: settings.store_name,
    currency: settings.currency,
    vat_rate: settings.vat_rate ?? env.vatRate,
    gift_wrap_fee: settings.gift_wrap_fee,
    support_email: settings.support_email,
    support_phone: settings.support_phone,
    prices_include_vat: false,
    delivery_zones: zones.map((zone) => ({
      code: zone.code,
      label: { en: zone.label_en, bn: zone.label_bn || zone.label_en },
      cities: zone.cities || [],
      cost: Number(zone.cost),
      eta_days: zone.eta_days,
      is_default: zone.is_default,
    })),
    payment_methods: methods,
    payments: {
      bkash: methods.find((m) => m.id === "bkash") || null,
      nagad: methods.find((m) => m.id === "nagad") || null,
      card_enabled: methods.some((m) => m.id === "card"),
    },
  };
};

module.exports = { getStorefrontConfig };
