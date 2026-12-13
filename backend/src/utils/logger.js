const { captureError, captureMessage } = require("../config/sentry");

// One JSON line per log. The same line shape is used by the request logger
// and the error middleware, so one log search finds a whole problem.

const write = (level, message, fields = {}) => {
  const line = {
    level,
    time: new Date().toISOString(),
    message,
    ...fields,
  };
  const text = JSON.stringify(line);
  if (level === "error") console.error(text);
  else console.log(text);
  return line;
};

const info = (message, fields) => write("info", message, fields);
const warn = (message, fields) => write("warn", message, fields);
const error = (message, err, fields = {}) => {
  if (err instanceof Error) {
    captureError(err, fields);
    return write("error", err.message, {
      ...fields,
      stack: err.stack,
    });
  }
  captureMessage(message, "error");
  return write("error", message, fields);
};

module.exports = { info, warn, error, write };
