"use client";

import { toastSuccess } from "@/lib/swal";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  FiChevronLeft,
  FiMapPin,
  FiPhone,
  FiMail,
  FiTruck,
  FiCreditCard,
  FiSend,
  FiRefreshCw,
} from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { useAuth } from "@/provider/AuthProvider";
import { PageHeader, Card, Dropdown, inputClass, inputStyle } from "@/components/admin/AdminUI";
import { paymentLabel, paymentStyle } from "@/components/admin/paymentStatus";
import {
  STATUS_TABS,
  STATUS_STYLE,
  statusLabel,
} from "@/components/admin/orderStatus";

const STATUS_OPTIONS = STATUS_TABS.filter((t) => t.key !== "all").map((t) => ({
  value: t.key,
  label: t.label,
}));

export default function AdminOrderDetailPage() {
  const { id } = useParams();
  const api = useAdminApi();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [order, setOrder] = useState(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [paymentNote, setPaymentNote] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundNote, setRefundNote] = useState("");

  const [courierConfigured, setCourierConfigured] = useState(false);
  const [courierBusy, setCourierBusy] = useState(false);
  const [courierError, setCourierError] = useState("");
  const [courierMessage, setCourierMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const json = await api(`/admin/orders/${id}`);
      setOrder(json.data);
      setStatus(json.data.status);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api("/admin/courier/status")
      .then((json) => setCourierConfigured(!!json.data?.configured))
      .catch(() => setCourierConfigured(false));
  }, [api]);

  const sendToCourier = async () => {
    setCourierError("");
    setCourierMessage("");
    setCourierBusy(true);
    try {
      await api(`/admin/orders/${id}/courier`, { method: "POST" });
      await load();
      setCourierMessage("Parcel created at Steadfast");
    } catch (e) {
      setCourierError(e.message);
    } finally {
      setCourierBusy(false);
    }
  };

  const refreshCourier = async () => {
    setCourierError("");
    setCourierMessage("");
    setCourierBusy(true);
    try {
      const json = await api(`/admin/orders/${id}/courier/sync`, {
        method: "POST",
      });
      await load();
      setCourierMessage(
        `Courier status: ${json.data?.shipment?.courier_status || "updated"}`,
      );
    } catch (e) {
      setCourierError(e.message);
    } finally {
      setCourierBusy(false);
    }
  };

  const saveStatus = async () => {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      await api(`/admin/orders/${id}/status`, {
        method: "PATCH",
        body: { status },
      });
      await load();
      toastSuccess(`Status changed to “${statusLabel(status)}”`);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const decidePayment = async (transactionId, approved) => {
    setError("");
    setMessage("");
    setPaymentBusy(true);
    try {
      await api(`/admin/payments/${transactionId}/verify`, {
        method: "PATCH",
        body: { approved, note: paymentNote.trim() },
      });
      setPaymentNote("");
      await load();
      toastSuccess(approved ? "Payment approved" : "Payment rejected");
    } catch (e) {
      setError(e.message);
    } finally {
      setPaymentBusy(false);
    }
  };

  const recordRefund = async () => {
    setError("");
    setMessage("");
    setPaymentBusy(true);
    try {
      await api(`/admin/orders/${id}/refunds`, {
        method: "POST",
        body: { amount: Number(refundAmount), note: refundNote.trim() },
      });
      setRefundAmount("");
      setRefundNote("");
      await load();
      toastSuccess("Refund recorded");
    } catch (e) {
      setError(e.message);
    } finally {
      setPaymentBusy(false);
    }
  };

  if (loading)
    return (
      <p className="py-10 text-center text-sm text-[var(--ph-text-faint)]">
        Loading...
      </p>
    );
  if (!order)
    return (
      <p className="py-10 text-center text-sm font-semibold text-[var(--ph-coral)]">
        {error || "Order not found"}
      </p>
    );

  const st = STATUS_STYLE[order.status] || STATUS_STYLE.pending;

  return (
    <div>
      <Link
        href="/admin/orders"
        className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ph-text-soft)] hover:text-[var(--ph-text)]"
      >
        <FiChevronLeft /> Back to orders
      </Link>

      <PageHeader
        title={`Order #${order.id}`}
        subtitle={`Placed ${new Date(order.created_at).toLocaleString("en-GB")} · ${order.user_id ? "Registered user" : "Guest checkout"}`}
        action={
          <span
            className="rounded-full px-4 py-1.5 text-xs font-bold"
            style={{ backgroundColor: st.bg, color: st.color }}
          >
            {statusLabel(order.status)}
          </span>
        }
      />

      {/* Status control */}
      <Card className="mb-5">
        <h2
          className="mb-3 text-base font-semibold text-[var(--ph-text)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Update status
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-64">
            <Dropdown
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
            />
          </div>
          <button
            type="button"
            onClick={saveStatus}
            disabled={saving || status === order.status}
            className="rounded-full px-6 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-50"
            style={{
              backgroundColor: "var(--ph-primary)",
              fontFamily: "var(--font-body)",
            }}
          >
            {saving ? "Saving..." : "Save Status"}
          </button>
        </div>
        <p
          className="mt-2 text-[11px] text-[var(--ph-text-faint)]"
          style={{ fontFamily: "var(--font-body)" }}
        >
          Cancelled / Returned / Refunded করলে stock নিজে থেকে ফেরত আসে।
        </p>
        {error && (
          <p className="mt-3 text-sm font-semibold text-[var(--ph-coral)]">
            {error}
          </p>
        )}
        {message && (
          <p
            className="mt-3 text-sm font-semibold"
            style={{ color: "#1E9C79" }}
          >
            {message}
          </p>
        )}
      </Card>

      <Card className="mb-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2
            className="text-base font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Courier (Steadfast)
          </h2>
          <span
            className="rounded-full px-3 py-1 text-[11px] font-bold capitalize"
            style={{ backgroundColor: "var(--ph-primary-soft)", color: "var(--ph-primary-dark)" }}
          >
            {order.courier_status
              ? String(order.courier_status).replace(/_/g, " ")
              : "Not sent"}
          </span>
        </div>

        {!courierConfigured ? (
          <p
            className="text-xs text-[var(--ph-text-faint)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            Courier is off. Add STEADFAST_API_KEY and STEADFAST_SECRET_KEY to
            the backend environment to send parcels from here.
          </p>
        ) : order.courier_consignment_id ? (
          <div style={{ fontFamily: "var(--font-body)" }}>
            <div className="flex flex-wrap gap-x-8 gap-y-1 text-sm text-[var(--ph-text-soft)]">
              <p>
                Consignment: <b>{order.courier_consignment_id}</b>
              </p>
              {order.courier_tracking_code && (
                <p>
                  Tracking code: <b>{order.courier_tracking_code}</b>
                </p>
              )}
              {order.courier_dispatched_at && (
                <p>
                  Sent:{" "}
                  <b>
                    {new Date(order.courier_dispatched_at).toLocaleDateString(
                      "en-GB",
                    )}
                  </b>
                </p>
              )}
            </div>
            {order.courier_synced_at && (
              <p className="mt-1 text-[11px] text-[var(--ph-text-faint)]">
                Last checked{" "}
                {new Date(order.courier_synced_at).toLocaleString("en-GB")}
              </p>
            )}
            <button
              type="button"
              onClick={refreshCourier}
              disabled={courierBusy}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold text-[var(--ph-text)] disabled:opacity-50"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <FiRefreshCw /> {courierBusy ? "Checking..." : "Refresh status"}
            </button>
            <p className="mt-2 text-[11px] text-[var(--ph-text-faint)]">
              Delivered and cancelled parcels update the order status and timeline.
            </p>
          </div>
        ) : (
          <div style={{ fontFamily: "var(--font-body)" }}>
            <p className="text-xs text-[var(--ph-text-soft)]">
              Send this order to Steadfast as one parcel. The COD amount is the
              order total when it is not paid yet, and 0 when it is paid.
            </p>
            <button
              type="button"
              onClick={sendToCourier}
              disabled={courierBusy || order.status === "cancelled"}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-[#1E2B2B] disabled:opacity-50"
              style={{ backgroundColor: "var(--ph-primary)" }}
            >
              <FiSend /> {courierBusy ? "Sending..." : "Send to Steadfast"}
            </button>
          </div>
        )}

        {courierError && (
          <p className="mt-3 text-sm font-semibold text-[var(--ph-coral)]">
            {courierError}
          </p>
        )}
        {courierMessage && (
          <p className="mt-3 text-sm font-semibold" style={{ color: "#1E9C79" }}>
            {courierMessage}
          </p>
        )}
      </Card>

      <Card className="mb-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2
            className="text-base font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Payment
          </h2>
          <span
            className="rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide"
            style={{
              backgroundColor: paymentStyle(order.payment_status).bg,
              color: paymentStyle(order.payment_status).color,
            }}
          >
            {paymentLabel(order.payment_status)}
          </span>
        </div>

        <div
          className="flex flex-wrap gap-x-8 gap-y-1 text-sm text-[var(--ph-text-soft)]"
          style={{ fontFamily: "var(--font-body)" }}
        >
          <p>
            Method: <b className="uppercase">{order.payment_method}</b>
          </p>
          <p>
            Amount due:{" "}
            <b>BDT {Number(order.total).toLocaleString()}</b>
          </p>
          {(order.refunds?.length || 0) > 0 && (
            <p>
              Refunded:{" "}
              <b>
                BDT{" "}
                {order.refunds
                  .reduce((sum, r) => sum + Number(r.amount), 0)
                  .toLocaleString()}
              </b>
            </p>
          )}
        </div>

        {order.payment_transactions?.length > 0 && (
          <div className="mt-4 space-y-2">
            {order.payment_transactions.map((txn) => {
              const st = paymentStyle(txn.status);
              const pending =
                txn.status === "pending_verification" || txn.status === "pending";
              return (
                <div
                  key={txn.id}
                  className="rounded-2xl border p-3"
                  style={{ borderColor: "var(--ph-border)" }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div style={{ fontFamily: "var(--font-body)" }}>
                      <p className="text-sm font-bold text-[var(--ph-text)]">
                        {txn.method.toUpperCase()} ·{" "}
                        {txn.transaction_id || txn.gateway_txn_id || `#${txn.id}`}
                      </p>
                      <p className="text-[11px] text-[var(--ph-text-faint)]">
                        {txn.sender_number ? `From ${txn.sender_number} · ` : ""}
                        BDT {Number(txn.amount).toLocaleString()} ·{" "}
                        {new Date(txn.created_at).toLocaleString("en-GB")}
                      </p>
                      {txn.admin_note && (
                        <p className="text-[11px] text-[var(--ph-text-soft)]">
                          Note: {txn.admin_note}
                        </p>
                      )}
                    </div>
                    <span
                      className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
                      style={{ backgroundColor: st.bg, color: st.color }}
                    >
                      {paymentLabel(txn.status)}
                    </span>
                  </div>

                  {isAdmin && pending && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        value={paymentNote}
                        onChange={(e) => setPaymentNote(e.target.value)}
                        placeholder="Reason for rejection (required when rejecting)"
                        className={`${inputClass} max-w-xs`}
                        style={inputStyle}
                      />
                      <button
                        type="button"
                        disabled={paymentBusy}
                        onClick={() => decidePayment(txn.id, true)}
                        className="rounded-full px-4 py-2 text-xs font-bold text-[#1E2B2B] disabled:opacity-50"
                        style={{ backgroundColor: "var(--ph-primary)" }}
                      >
                        Approve payment
                      </button>
                      <button
                        type="button"
                        disabled={paymentBusy}
                        onClick={() => decidePayment(txn.id, false)}
                        className="rounded-full border px-4 py-2 text-xs font-bold text-[var(--ph-coral)] disabled:opacity-50"
                        style={{ borderColor: "var(--ph-border)" }}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {isAdmin && ["paid", "refunded"].includes(order.payment_status) && (
          <div
            className="mt-4 border-t pt-4"
            style={{ borderColor: "var(--ph-border)" }}
          >
            <h3
              className="mb-2 text-sm font-semibold text-[var(--ph-text)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Record a refund
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min="0"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder={`Up to ${Math.max(
                  0,
                  Number(order.total) -
                    (order.refunds || []).reduce(
                      (sum, r) => sum + Number(r.amount),
                      0,
                    ),
                )}`}
                className={`${inputClass} max-w-[160px]`}
                style={inputStyle}
              />
              <input
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                placeholder="Note (optional)"
                className={`${inputClass} max-w-xs`}
                style={inputStyle}
              />
              <button
                type="button"
                disabled={paymentBusy || !refundAmount}
                onClick={recordRefund}
                className="rounded-full border px-4 py-2 text-xs font-bold text-[var(--ph-text)] disabled:opacity-50"
                style={{ borderColor: "var(--ph-border)" }}
              >
                Record refund
              </button>
            </div>
            <p className="mt-2 text-[11px] text-[var(--ph-text-faint)]">
              Record-only: it does not move money or change the order status.
            </p>

            {(order.refunds?.length || 0) > 0 && (
              <div className="mt-3 space-y-1">
                {order.refunds.map((r) => (
                  <p
                    key={r.id}
                    className="text-[11px] text-[var(--ph-text-soft)]"
                    style={{ fontFamily: "var(--font-body)" }}
                  >
                    BDT {Number(r.amount).toLocaleString()} ·{" "}
                    {new Date(r.created_at).toLocaleDateString("en-GB")}
                    {r.note ? ` · ${r.note}` : ""}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {order.return_request && (
        <Card className="mb-5">
          <h2
            className="mb-2 text-base font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Return request ({order.return_request.status})
          </h2>
          <p
            className="text-sm text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            <b>{order.return_request.reason}</b>
            {order.return_request.note ? `: ${order.return_request.note}` : ""}
          </p>
          <p className="mt-1 text-[11px] text-[var(--ph-text-faint)]">
          </p>
        </Card>
      )}

      {/* Items */}
      <Card className="mb-5">
        <h2
          className="mb-4 text-base font-semibold text-[var(--ph-text)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Items ({order.items.length})
        </h2>
        <div className="space-y-3">
          {order.items.map((it) => (
            <div
              key={it.id}
              className="flex items-center gap-3 border-b pb-3 last:border-b-0 last:pb-0"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <div
                className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-white"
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
                <p className="flex items-center gap-1.5 text-[11px] text-[var(--ph-text-faint)]">
                  {it.color_hex && (
                    <span
                      className="h-3 w-3 rounded-full border"
                      style={{ backgroundColor: it.color_hex }}
                    />
                  )}
                  {it.brand_name} {it.color_name ? `· ${it.color_name}` : ""} ·
                  SKU {it.sku || "—"}
                </p>
                <p className="text-[11px] text-[var(--ph-text-soft)]">
                  {Number(it.unit_price).toLocaleString()} × {it.quantity}
                </p>
              </div>
              <p
                className="text-sm font-bold text-[var(--ph-text)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                BDT {(Number(it.unit_price) * it.quantity).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <h2
            className="mb-3 text-base font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Customer
          </h2>
          <div
            className="space-y-2 text-sm text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            <p className="font-semibold text-[var(--ph-text)]">{order.name}</p>
            <p className="flex items-center gap-2">
              <FiPhone /> {order.phone}
            </p>
            {order.email && (
              <p className="flex items-center gap-2">
                <FiMail /> {order.email}
              </p>
            )}
            <p className="flex items-start gap-2">
              <FiMapPin className="mt-0.5 shrink-0" /> {order.shipping_address},{" "}
              {order.city}
            </p>
            <p className="flex items-center gap-2">
              <FiTruck />{" "}
              {order.delivery_option === "INSIDE_DHAKA"
                ? "Inside Dhaka"
                : "Outside Dhaka"}
            </p>
            <p className="flex items-center gap-2 uppercase">
              <FiCreditCard /> {order.payment_method}
            </p>
          </div>
        </Card>

        <Card>
          <h2
            className="mb-3 text-base font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Billing
          </h2>
          <div
            className="space-y-2 text-sm"
            style={{ fontFamily: "var(--font-body)" }}
          >
            <div className="flex justify-between text-[var(--ph-text-soft)]">
              <span>Subtotal</span>
              <span>BDT {Number(order.subtotal).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[var(--ph-text-soft)]">
              <span>Shipping</span>
              <span>BDT {Number(order.shipping_cost).toLocaleString()}</span>
            </div>
            <div
              className="flex justify-between border-t pt-2 font-bold text-[var(--ph-text)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <span>Total</span>
              <span style={{ color: "var(--ph-primary-dark)" }}>
                BDT {Number(order.total).toLocaleString()}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
