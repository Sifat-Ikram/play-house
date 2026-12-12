const env = require("../config/env");

const errorMiddleware = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const badJson = err.type === "entity.parse.failed";
  const statusCode = badJson
    ? 400
    : Number(err.statusCode || err.status) || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error(
      JSON.stringify({
        level: "error",
        request_id: req.id,
        method: req.method,
        path: req.originalUrl,
        message: err.message,
        stack: err.stack,
      }),
    );
  }

  // Never expose internal failure details (SQL, stack traces, provider
  // responses) to clients. Validation/auth errors keep their message.
  const message = isServerError
    ? "Something went wrong. Please try again."
    : badJson
      ? "Invalid JSON body"
      : err.message || "Request failed";

  const body = { success: false, message };

  if (!isServerError && err.details) body.details = err.details;
  if (!env.isProduction && isServerError) body.debug = err.message;

  return res.status(statusCode).json(body);
};

module.exports = errorMiddleware;
