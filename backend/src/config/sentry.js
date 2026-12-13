const Sentry = require("@sentry/node");
const env = require("./env");

// Sentry is off until a DSN key is set. One place controls on/off.
// DSN key names: backend SENTRY_DSN. Frontend NEXT_PUBLIC_SENTRY_DSN.
const enabled = Boolean(env.sentryDsn);

if (enabled) {
  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.nodeEnv,
    tracesSampleRate: env.isProduction ? 0.1 : 1.0,
  });
}

const captureError = (error, context) => {
  if (!enabled || !error) return;
  try {
    Sentry.withScope((scope) => {
      if (context) scope.setContext("request", context);
      Sentry.captureException(error);
    });
  } catch {
    // A logging error must never break a request.
  }
};

const captureMessage = (message, level = "warning") => {
  if (!enabled) return;
  try {
    Sentry.captureMessage(message, level);
  } catch {
    // A logging error must never break a request.
  }
};

// Express 5 middleware. Setup, request handler, and error handler.
const sentryMiddleware = () => {
  if (!enabled) return [];
  return [Sentry.setupExpressErrorHandler()];
};

module.exports = { Sentry, enabled, captureError, captureMessage, sentryMiddleware };
