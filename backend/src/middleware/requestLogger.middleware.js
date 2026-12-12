const crypto = require("crypto");

// Every response carries an id, and every request is one JSON log line. This
// makes it possible to follow one order/payment across the logs.
const requestLogger = (req, res, next) => {
  const id = req.headers["x-request-id"] || crypto.randomUUID();
  req.id = id;
  res.setHeader("X-Request-Id", id);

  const start = process.hrtime.bigint();

  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const line = {
      level: res.statusCode >= 500 ? "error" : "info",
      time: new Date().toISOString(),
      request_id: id,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      duration_ms: Math.round(ms * 10) / 10,
      ip: req.ip,
    };

    console.log(JSON.stringify(line));
  });

  next();
};

module.exports = { requestLogger };
