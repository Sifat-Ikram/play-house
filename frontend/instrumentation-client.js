import * as Sentry from "@sentry/nextjs";

// Sentry is off until a DSN key is set. One place controls on/off.
// DSN key name here: NEXT_PUBLIC_SENTRY_DSN. Backend uses SENTRY_DSN.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
