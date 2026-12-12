"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Swal from "@/lib/swal";
import {
  FiClock,
  FiCheckCircle,
  FiTruck,
  FiPackage,
  FiXCircle,
  FiRotateCcw,
  FiFileText,
} from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";
import { Modal } from "@/components/admin/AdminUI";
import { paymentLabel, paymentStyle } from "@/components/admin/paymentStatus";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const STEPS = [
  { key: "pending", label: "Order placed", icon: FiClock },
  { key: "confirmed", label: "Confirmed", icon: FiCheckCircle },
  { key: "shipped", label: "Shipped", icon: FiTruck },
  { key: "delivered", label: "Delivered", icon: FiPackage },
];

const OFF_PATH = {
  cancelled: { label: "Cancelled", icon: FiXCircle },
  return_requested: { label: "Return requested", icon: FiRotateCcw },
  returned: { label: "Returned", icon: FiRotateCcw },
  refunded: { label: "Refunded", icon: FiRotateCcw },
};

const REASONS = ["Damaged", "Wrong item", "Not as described", "Other"];

const fmt = (d) =>
  new Date(d).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function OrderTimeline({ history = [] }) {
  const reached = (key) => history.find((h) => h.status === key);
  const offPath = history.filter((h) => OFF_PATH[h.status]);
  const lastStatus = history[history.length - 1]?.status;

  const rows = [
    ...STEPS.map((s) => ({ ...s, entry: reached(s.key), off: false })),
    ...offPath.map((h) => ({
      key: `${h.status}-${h.created_at}`,
      ...OFF_PATH[h.status],
      entry: h,
      off: true,
    })),
  ];

  return (
    <ol className="relative space-y-5">
      {rows.map((r, i) => {
        const Icon = r.icon;
        const done = !!r.entry;
        const current =
          r.entry &&
          (r.key === lastStatus ||
            (r.off && r.entry === history[history.length - 1]));
        const color = r.off
          ? "var(--ph-coral)"
          : done
            ? "#1E9C79"
            : "var(--ph-border)";

        return (
          <li key={r.key} className="relative flex gap-3.5">
            {i < rows.length - 1 && (
              <span
                className="absolute left-[15px] top-8 h-[calc(100%+4px)] w-0.5"
                style={{
                  backgroundColor:
                    done && !r.off ? "#9FE8CE" : "var(--ph-border)",
                }}
              />
            )}
            <span
              className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm"
              style={{
                backgroundColor: done ? color : "var(--ph-surface)",
                border: `2px solid ${color}`,
                color: done ? "#fff" : "var(--ph-text-faint)",
              }}
            >
              <Icon />
            </span>
            <div style={{ fontFamily: "var(--font-body)" }}>
              <p
                className="text-sm font-bold"
                style={{
                  color: done ? "var(--ph-text)" : "var(--ph-text-faint)",
                }}
              >
                {r.label}
                {current && (
                  <span
                    className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: "var(--ph-primary-soft)",
                      color: "var(--ph-primary-dark)",
                    }}
                  >
                    Current
                  </span>
                )}
              </p>
              <p className="text-[11px] text-[var(--ph-text-faint)]">
                {r.entry ? fmt(r.entry.created_at) : "Pending"}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function TrackResult({
  data,
  invoiceHref,
  showItems = true,
  onChanged,
}) {
  const { authFetch, isLoggedIn } = useAuth();
  const [returnOpen, setReturnOpen] = useState(false);
  const [reason, setReason] = useState("Damaged");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // An order is held only while its payment window is open. Payments can be
  // finished from this page too, so a closed tab never leaves an order stuck.
  const deadline = data.payment_due_at ? new Date(data.payment_due_at) : null;
  const windowClosed = !!deadline && deadline.getTime() < Date.now();
  const payable =
    data.status === "pending" &&
    ["unpaid", "pending", "failed", "cancelled"].includes(
      data.payment_status,
    ) &&
    !windowClosed;

  const needsManualPayment =
    ["bkash", "nagad"].includes(data.payment_method) && payable;
  const needsCardPayment = data.payment_method === "card" && payable;

  const [manualAccount, setManualAccount] = useState(null);
  const [payFrom, setPayFrom] = useState("");
  const [payTrx, setPayTrx] = useState("");
  const [payError, setPayError] = useState("");
  const [cardBusy, setCardBusy] = useState(false);
  const [cardError, setCardError] = useState("");

  useEffect(() => {
    if (!needsManualPayment) return;
    let cancelled = false;
    fetch(`${baseUrl}/storefront/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.data) {
          setManualAccount(json.data.payments?.[data.payment_method] || null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [needsManualPayment, data.payment_method]);

  const submitManualPayment = async () => {
    setPayError("");
    if (!payFrom.trim() || !payTrx.trim()) {
      setPayError("Enter the number you paid from and the TrxID.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`${baseUrl}/payments/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: data.id,
          method: data.payment_method,
          sender_number: payFrom.trim(),
          transaction_id: payTrx.trim(),
          phone: data.phone,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not submit payment");

      setPayFrom("");
      setPayTrx("");
      Swal.fire({
        icon: "success",
        title: "Payment submitted",
        text: "We will verify your transaction and email you shortly.",
        confirmButtonColor: "#F5A623",
      });
      onChanged?.();
    } catch (e) {
      setPayError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const startCardPayment = async () => {
    setCardError("");
    setCardBusy(true);
    try {
      const res = await fetch(`${baseUrl}/payments/card/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: data.id, phone: data.phone }),
      });
      const json = await res.json();
      if (!res.ok || !json?.data?.gateway_url) {
        throw new Error(json.message || "Could not start the card payment");
      }
      window.location.assign(json.data.gateway_url);
    } catch (e) {
      setCardError(e.message);
      setCardBusy(false);
    }
  };

  const submitReturn = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await authFetch(`${baseUrl}/orders/${data.id}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, note }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not request return");
      setReturnOpen(false);
      Swal.fire({
        icon: "success",
        title: "Return requested",
        text: "We'll review your request soon.",
        confirmButtonColor: "#F5A623",
      });
      onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className="text-lg font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Order #{data.id}
          </h2>
          <p
            className="text-xs text-[var(--ph-text-faint)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            Placed {fmt(data.created_at)} · BDT{" "}
            {Number(data.total).toLocaleString()}
          </p>
          {data.payment_status && (
            <span
              className="mt-2 inline-block rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: paymentStyle(data.payment_status).bg,
                color: paymentStyle(data.payment_status).color,
                fontFamily: "var(--font-body)",
              }}
            >
              {paymentLabel(data.payment_status)} · {data.payment_method}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {invoiceHref && (
            <Link
              href={invoiceHref}
              className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold text-[var(--ph-text)] hover:bg-[var(--ph-primary-soft)]"
              style={{
                borderColor: "var(--ph-border)",
                fontFamily: "var(--font-body)",
              }}
            >
              <FiFileText /> Invoice
            </Link>
          )}
          {isLoggedIn && data.can_return && (
            <button
              type="button"
              onClick={() => setReturnOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-[#1E2B2B]"
              style={{
                backgroundColor: "var(--ph-primary)",
                fontFamily: "var(--font-body)",
              }}
            >
              <FiRotateCcw /> Request return
            </button>
          )}
        </div>
      </div>

      <OrderTimeline history={data.history} />

      {data.courier_tracking_code && (
        <div
          className="mt-4 rounded-xl p-3 text-xs"
          style={{
            backgroundColor: "var(--ph-primary-soft)",
            color: "var(--ph-text)",
            fontFamily: "var(--font-body)",
          }}
        >
          Courier {data.courier_provider === "steadfast" ? "(Steadfast) " : ""}
          tracking code: <b>{data.courier_tracking_code}</b>
          {data.courier_status
            ? ` · ${data.courier_status.replace(/_/g, " ")}`
            : ""}
        </div>
      )}

      {data.can_return && data.return_deadline && (
        <p
          className="mt-4 text-[11px] text-[var(--ph-text-faint)]"
          style={{ fontFamily: "var(--font-body)" }}
        >
          You can request a return until{" "}
          {new Date(data.return_deadline).toLocaleDateString("en-GB")}.
        </p>
      )}

      {needsCardPayment && (
        <div
          className="mt-5 rounded-2xl border p-4"
          style={{ borderColor: "var(--ph-border)" }}
        >
          <h3
            className="mb-1 text-sm font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Complete your payment
          </h3>
          <p
            className="mb-3 text-xs text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            Your order is reserved. Pay <b>BDT {data.total ? Number(data.total).toLocaleString() : ""}</b>{" "}
            with your card to confirm it.
            {deadline && (
              <>
                {" "}Pay before <b>{fmt(deadline)}</b>.
              </>
            )}
          </p>
          {cardError && (
            <p className="mb-2 text-xs font-semibold text-[var(--ph-coral)]">
              {cardError}
            </p>
          )}
          <button
            type="button"
            onClick={startCardPayment}
            disabled={cardBusy}
            className="rounded-full px-5 py-2.5 text-xs font-bold text-[#1E2B2B] disabled:opacity-60"
            style={{
              backgroundColor: "var(--ph-primary)",
              fontFamily: "var(--font-body)",
            }}
          >
            {cardBusy ? "Opening payment..." : "Pay with card"}
          </button>
        </div>
      )}

      {needsManualPayment && (
        <div
          className="mt-5 rounded-2xl border p-4"
          style={{ borderColor: "var(--ph-border)" }}
        >
          <h3
            className="mb-1 text-sm font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Complete your payment
          </h3>
          <p
            className="mb-3 text-xs text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            Send <b>BDT {Number(data.total).toLocaleString()}</b> to{" "}
            <b>{manualAccount?.account_number || "our bKash/Nagad number"}</b>{" "}
            ({manualAccount?.account_type || "personal"}), then enter the TrxID.
            {deadline && (
              <>
                {" "}Pay before <b>{fmt(deadline)}</b>.
              </>
            )}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={payFrom}
              onChange={(e) => setPayFrom(e.target.value)}
              placeholder="Number you paid from"
              className="w-full rounded-full border px-4 py-2.5 text-sm outline-none"
              style={{
                borderColor: "var(--ph-border)",
                backgroundColor: "var(--ph-bg)",
                color: "var(--ph-text)",
                fontFamily: "var(--font-body)",
              }}
            />
            <input
              value={payTrx}
              onChange={(e) => setPayTrx(e.target.value)}
              placeholder="TrxID"
              maxLength={30}
              className="w-full rounded-full border px-4 py-2.5 text-sm uppercase tracking-wide outline-none"
              style={{
                borderColor: "var(--ph-border)",
                backgroundColor: "var(--ph-bg)",
                color: "var(--ph-text)",
                fontFamily: "var(--font-body)",
              }}
            />
            <button
              type="button"
              onClick={submitManualPayment}
              disabled={busy}
              className="shrink-0 rounded-full px-5 py-2.5 text-xs font-bold text-[#1E2B2B] disabled:opacity-60"
              style={{
                backgroundColor: "var(--ph-primary)",
                fontFamily: "var(--font-body)",
              }}
            >
              {busy ? "Submitting..." : "Submit payment"}
            </button>
          </div>
          {payError && (
            <p className="mt-2 text-xs font-semibold text-[var(--ph-coral)]">
              {payError}
            </p>
          )}
        </div>
      )}

      {windowClosed &&
        ["card", "bkash", "nagad"].includes(data.payment_method) &&
        data.payment_status !== "paid" && (
          <div
            className="mt-5 rounded-2xl p-3 text-xs"
            style={{
              backgroundColor: "#FFE7E3",
              color: "#8A3320",
              fontFamily: "var(--font-body)",
            }}
          >
            The payment window for this order has closed. The order is cancelled
            and the stock is released. Please place a new order if you still want
            these toys.
          </div>
        )}

      {data.payment_status === "pending_verification" && (
        <div
          className="mt-5 rounded-2xl p-3 text-xs"
          style={{
            backgroundColor: "#FFF3D6",
            color: "#8A4A0C",
            fontFamily: "var(--font-body)",
          }}
        >
          Your payment is under review. We will email you as soon as it is
          verified.
        </div>
      )}

      {data.return_request && (
        <div
          className="mt-4 rounded-xl p-3 text-xs"
          style={{
            backgroundColor: "#FFE9D2",
            color: "#8A4A0C",
            fontFamily: "var(--font-body)",
          }}
        >
          Return request ({data.return_request.status}):{" "}
          {data.return_request.reason}
        </div>
      )}

      {showItems && (
        <div
          className="mt-6 space-y-3 border-t pt-4"
          style={{ borderColor: "var(--ph-border)" }}
        >
          {data.items.map((it) => (
            <div key={it.id} className="flex items-center gap-3">
              <div
                className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border bg-white"
                style={{ borderColor: "var(--ph-border)" }}
              >
                {it.display_image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={it.display_image_url}
                    alt=""
                    className="h-full w-full object-contain"
                  />
                )}
              </div>
              <div
                className="min-w-0 flex-1"
                style={{ fontFamily: "var(--font-body)" }}
              >
                <p className="truncate text-sm font-semibold text-[var(--ph-text)]">
                  {it.product_name}
                </p>
                <p className="text-[11px] text-[var(--ph-text-faint)]">
                  {it.brand_name}
                  {it.color_name ? ` · ${it.color_name}` : ""} · Qty{" "}
                  {it.quantity}
                </p>
              </div>
              <p className="text-sm font-bold text-[var(--ph-text)]">
                BDT {(Number(it.unit_price) * it.quantity).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        title="Request a return"
      >
        <p
          className="mb-3 text-sm text-[var(--ph-text-soft)]"
          style={{ fontFamily: "var(--font-body)" }}
        >
          Why do you want to return this order?
        </p>
        <div className="flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className="rounded-full border px-3.5 py-1.5 text-xs font-bold"
              style={{
                borderColor:
                  reason === r ? "var(--ph-primary)" : "var(--ph-border)",
                backgroundColor:
                  reason === r ? "var(--ph-primary-soft)" : "transparent",
                color: "var(--ph-text)",
              }}
            >
              {r}
            </button>
          ))}
        </div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Anything else we should know? (optional)"
          className="mt-4 w-full resize-none rounded-2xl border px-4 py-3 text-sm outline-none"
          style={{
            borderColor: "var(--ph-border)",
            backgroundColor: "var(--ph-bg)",
            color: "var(--ph-text)",
            fontFamily: "var(--font-body)",
          }}
        />
        {error && (
          <p className="mt-3 text-sm font-semibold text-[var(--ph-coral)]">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={submitReturn}
          disabled={busy}
          className="mt-4 rounded-full px-6 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-60"
          style={{
            backgroundColor: "var(--ph-primary)",
            fontFamily: "var(--font-body)",
          }}
        >
          {busy ? "Sending..." : "Submit request"}
        </button>
      </Modal>
    </div>
  );
}
