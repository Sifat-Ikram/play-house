const env = require("../config/env");

// Local dev servers choose their own port, and the browser may reach them as
// either localhost or 127.0.0.1. Both must pass in development, or the
// storefront's browser calls fail with a CORS error even though the API works.
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const isLocalOrigin = (origin) => LOCAL_ORIGIN.test(origin);

const isOriginAllowed = (origin) => {
  // Server-to-server calls and same-origin requests have no Origin header.
  if (!origin) return true;

  if (env.corsOrigins.includes(origin)) return true;

  return !env.isProduction && isLocalOrigin(origin);
};

module.exports = { isOriginAllowed, isLocalOrigin };
