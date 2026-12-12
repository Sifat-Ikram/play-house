"use client";

import { FiX } from "react-icons/fi";

// Small confirm dialog used before an order is created for bKash, Nagad and
// card payments. Cancel closes it and nothing is saved.
export default function PaymentModal({
  title,
  description,
  confirmLabel = "Confirm",
  busy = false,
  error = "",
  onClose,
  onConfirm,
  children,
}) {
  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-[24px] bg-[var(--ph-surface)] p-5 shadow-2xl sm:rounded-[24px] sm:p-6">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2
            className="text-lg font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1 text-[var(--ph-text-faint)] hover:bg-[var(--ph-primary-soft)]"
          >
            <FiX />
          </button>
        </div>

        {description && (
          <p
            className="mb-4 text-xs leading-relaxed text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            {description}
          </p>
        )}

        {children}

        {error && (
          <p
            className="mt-3 text-xs font-semibold text-[var(--ph-coral)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-full border px-4 py-3 text-sm font-bold text-[var(--ph-text)] disabled:opacity-60"
            style={{
              borderColor: "var(--ph-border)",
              fontFamily: "var(--font-body)",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="flex-1 rounded-full px-4 py-3 text-sm font-bold text-[#1E2B2B] shadow-md disabled:opacity-60"
            style={{
              backgroundColor: "var(--ph-primary)",
              fontFamily: "var(--font-body)",
            }}
          >
            {busy ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
