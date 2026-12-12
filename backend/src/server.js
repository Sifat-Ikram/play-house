const app = require("./app");
const env = require("./config/env");
const { connectDB, closeDB } = require("./config/db");
const {
  expireStaleOrders,
} = require("./services/paymentLifecycle.service");

// Unpaid orders hold stock. Release it when their payment window closes.
const sweepExpiredPayments = () =>
  expireStaleOrders()
    .then((result) => {
      if (result.expired > 0) {
        console.log(`[payments] cancelled ${result.expired} expired order(s)`);
      }
    })
    .catch((error) =>
      console.error("[payments:expire]", error.message),
    );

const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });

    // Keep one slow client from holding a connection forever.
    server.requestTimeout = 60_000;
    server.headersTimeout = 65_000;

    sweepExpiredPayments();
    const expiryTimer = setInterval(sweepExpiredPayments, 10 * 60 * 1000);
    expiryTimer.unref();

    let shuttingDown = false;
    const shutdown = async (signal, code = 0) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(
        JSON.stringify({ level: "info", message: `${signal} received, shutting down` }),
      );

      const force = setTimeout(() => process.exit(1), 10_000);
      force.unref();

      server.close(async () => {
        try {
          await closeDB();
        } catch (error) {
          console.error("Failed to close database pool:", error.message);
        }
        process.exit(code);
      });
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));

    process.on("unhandledRejection", (reason) => {
      console.error("Unhandled rejection:", reason);
      shutdown("unhandledRejection", 1);
    });

    process.on("uncaughtException", (error) => {
      console.error("Uncaught exception:", error);
      shutdown("uncaughtException", 1);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();