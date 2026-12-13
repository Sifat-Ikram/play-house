"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      Sentry.captureException(error);
    }
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            fontFamily: "Arial, sans-serif",
            textAlign: "center",
          }}
        >
          <div>
            <h1 style={{ fontSize: "1.5rem" }}>Something went wrong</h1>
            <p style={{ marginTop: "0.5rem", color: "#4d5c5e" }}>
              Please try again. If the problem continues, contact us.
            </p>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                marginTop: "1rem",
                borderRadius: "999px",
                padding: "0.6rem 1.5rem",
                backgroundColor: "#f5a623",
                color: "#1e2b2b",
                fontWeight: 700,
                border: "none",
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
