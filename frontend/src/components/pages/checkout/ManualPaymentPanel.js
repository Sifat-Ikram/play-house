"use client";

import { FiCheckCircle, FiInfo, FiSmartphone } from "react-icons/fi";

const inputCls =
  "w-full rounded-full border px-4 py-3 text-sm outline-none  transition-colors";

const inputSt = {
  borderColor: "var(--ph-border)",
  backgroundColor: "var(--ph-bg)",
  color: "var(--ph-text)",
  fontFamily: "var(--font-body)",
};

export default function ManualPaymentPanel({
  order,
  method,
  payBefore,
  values,
  onChange,
  onSubmit,
  busy,
  error,
}) {
  const name = method?.label?.en || order.payment_method;
  const deadline = payBefore ? new Date(payBefore) : null;

  return (
    <div className="mx-auto max-w-2xl rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5 sm:p-7">
      <div className="mb-4 flex items-center gap-3">
        <span
          className="flex h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: "var(--ph-primary-soft)" }}
        >
          <FiSmartphone
            className="text-xl"
            style={{ color: "var(--ph-primary-dark)" }}
          />
        </span>
        <div>
          <h2
            className="text-lg font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Pay with {name}
          </h2>
          <p
            className="text-xs text-[var(--ph-text-faint)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            Order #{order.id} is reserved. Send the money, then enter the TrxID.
          </p>
        </div>
      </div>

      <div
        className="mb-5 rounded-2xl border p-4 text-sm"
        style={{
          borderColor: "var(--ph-border)",
          backgroundColor: "var(--ph-primary-soft)",
          fontFamily: "var(--font-body)",
          color: "var(--ph-text)",
        }}
      >
        <p className="mb-2 flex justify-between">
          <span className="text-[var(--ph-text-soft)]">Amount to send</span>
          <span className="font-bold">
            BDT {Number(order.total).toLocaleString()}
          </span>
        </p>
        <p className="mb-2 flex justify-between">
          <span className="text-[var(--ph-text-soft)]">{name} number</span>
          <span className="font-bold tracking-wide">
            {method?.account_number || "Contact us"}
          </span>
        </p>
        {method?.account_type && (
          <p className="mb-2 flex justify-between">
            <span className="text-[var(--ph-text-soft)]">Account type</span>
            <span className="font-semibold capitalize">
              {method.account_type}
            </span>
          </p>
        )}
        <p className="mt-3 flex items-start gap-2 text-[11px] text-[var(--ph-text-soft)]">
          <FiInfo className="mt-0.5 shrink-0" />
          {method?.instructions?.en ||
            `Send the exact amount with ${name} and submit the TrxID below.`}
        </p>
        {deadline && (
          <p className="mt-2 text-[11px] font-semibold text-[var(--ph-text-soft)]">
            Pay before{" "}
            {deadline.toLocaleString("en-GB", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            or the order is cancelled and the stock is released.
          </p>
        )}
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label
            className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[var(--ph-text-faint)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            Number you paid from
          </label>
          <input
            type="tel"
            value={values.sender_number}
            onChange={(e) => onChange({ sender_number: e.target.value })}
            placeholder="01XXXXXXXXX"
            className={inputCls}
            style={inputSt}
          />
        </div>
        <div>
          <label
            className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[var(--ph-text-faint)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            Transaction ID (TrxID)
          </label>
          <input
            type="text"
            value={values.transaction_id}
            onChange={(e) => onChange({ transaction_id: e.target.value })}
            placeholder="e.g. 8N7A6C5D4E"
            maxLength={30}
            className={`${inputCls} uppercase tracking-wide`}
            style={inputSt}
          />
        </div>

        {error && (
          <p
            className="text-xs font-semibold text-[var(--ph-coral)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-bold text-[#1E2B2B] shadow-md transition-shadow hover:shadow-lg disabled:opacity-60"
          style={{
            backgroundColor: "var(--ph-primary)",
            fontFamily: "var(--font-body)",
          }}
        >
          <FiCheckCircle />
          {busy ? "Submitting..." : "Submit payment for verification"}
        </button>

        <p
          className="text-center text-[11px] text-[var(--ph-text-faint)]"
          style={{ fontFamily: "var(--font-body)" }}
        >
          We verify bKash/Nagad payments manually, usually within one business
          day.
        </p>
      </form>
    </div>
  );
}
