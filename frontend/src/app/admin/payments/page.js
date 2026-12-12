"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Swal from "@/lib/swal";
import useAdminApi from "@/components/admin/useAdminApi";
import { PageHeader, Card } from "@/components/admin/AdminUI";
import { paymentLabel, paymentStyle } from "@/components/admin/paymentStatus";

const TABS = [
  { key: "all", label: "All" },
  { key: "pending_verification", label: "Verify payment" },
  { key: "awaiting", label: "Awaiting payment" },
  { key: "paid", label: "Paid" },
  { key: "failed", label: "Failed" },
];

const dueLabel = (value) => {
  if (!value) return "No deadline";
  const due = new Date(value).getTime();
  const diff = due - Date.now();
  if (diff <= 0) return "Expired";
  const minutes = Math.round(diff / 60000);
  if (minutes < 60) return `${minutes} min left`;
  return `${Math.round(minutes / 60)} h left`;
};

const money = (v) => `BDT ${Number(v || 0).toLocaleString()}`;

export default function AdminPaymentsPage() {
  const api = useAdminApi();
  const [tab, setTab] = useState("all");
  const [rows, setRows] = useState([]);
  const [awaiting, setAwaiting] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "awaiting") {
        const json = await api("/admin/payments/awaiting");
        setAwaiting(json.data || []);
      } else {
        const json = await api(
          `/admin/payments${tab === "all" ? "" : `?status=${tab}`}`,
        );
        setRows(json.data || []);
      }
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, tab]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (row, approved) => {
    const result = await Swal.fire({
      title: approved ? "Approve this payment?" : "Reject this payment?",
      html: `<p style="font-size:13px;color:#6B7A7A">${row.method.toUpperCase()} · ${money(row.amount)} · ${row.transaction_id || row.gateway_txn_id || `#${row.id}`}</p>`,
      input: "text",
      inputPlaceholder: approved
        ? "Note (optional)"
        : "Reason for rejection (required)",
      inputValidator: approved
        ? undefined
        : (value) =>
            String(value || "").trim()
              ? undefined
              : "Give a reason for the rejection",
      showCancelButton: true,
      confirmButtonText: approved ? "Approve" : "Reject",
      confirmButtonColor: approved ? "#F5A623" : "#D9503F",
      reverseButtons: true,
    });
    if (!result.isConfirmed) return;

    setBusyId(row.id);
    setError("");
    try {
      await api(`/admin/payments/${row.id}/verify`, {
        method: "PATCH",
        body: { approved, note: String(result.value || "").trim() },
      });
      await load();
      Swal.fire({
        icon: "success",
        title: approved ? "Payment approved" : "Payment rejected",
        confirmButtonColor: "#F5A623",
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const expireNow = async () => {
    setBusyId("expire");
    setError("");
    try {
      const json = await api("/admin/payments/expire", { method: "POST" });
      await load();
      Swal.fire({
        icon: "success",
        title: "Expiry check done",
        text: json.message,
        confirmButtonColor: "#F5A623",
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Manual bKash/Nagad transactions, card payments and unpaid orders"
      />

      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-2">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className="shrink-0 rounded-full border px-4 py-2 text-xs font-bold"
              style={{
                backgroundColor: active ? "var(--ph-primary)" : "var(--ph-surface)",
                borderColor: active ? "var(--ph-primary)" : "var(--ph-border)",
                color: "#1E2B2B",
                fontFamily: "var(--font-body)",
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}

      {tab === "awaiting" && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p
            className="text-xs text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            Orders that still wait for money. Past the deadline, the order is
            cancelled and the stock goes back.
          </p>
          <button
            type="button"
            disabled={busyId === "expire"}
            onClick={expireNow}
            className="rounded-full border px-4 py-2 text-xs font-bold text-[var(--ph-text)] disabled:opacity-50"
            style={{ borderColor: "var(--ph-border)" }}
          >
            {busyId === "expire" ? "Checking..." : "Cancel expired orders"}
          </button>
        </div>
      )}

      {tab === "awaiting" ? (
        <Card className="overflow-x-auto !p-0">
          <table
            className="w-full min-w-[760px] text-left text-sm"
            style={{ fontFamily: "var(--font-body)" }}
          >
            <thead>
              <tr
                className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
                style={{ borderColor: "var(--ph-border)" }}
              >
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Payment window</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                    Loading...
                  </td>
                </tr>
              )}
              {!loading && awaiting.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                    Every order has its payment. Nothing to follow up.
                  </td>
                </tr>
              )}
              {awaiting.map((o) => {
                const st = paymentStyle(o.payment_status);
                const expired = o.payment_due_at
                  ? new Date(o.payment_due_at).getTime() <= Date.now()
                  : false;
                return (
                  <tr
                    key={o.id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-bold text-[var(--ph-text)] hover:underline"
                      >
                        #{o.id}
                      </Link>
                      <p className="text-[11px] text-[var(--ph-text-faint)]">
                        {o.item_count} item{o.item_count === 1 ? "" : "s"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--ph-text)]">{o.name}</p>
                      <p className="text-[11px] text-[var(--ph-text-faint)]">{o.phone}</p>
                    </td>
                    <td className="px-4 py-3 uppercase text-[var(--ph-text-soft)]">
                      {o.payment_method}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--ph-text)]">
                      {money(o.total)}
                    </td>
                    <td className="px-4 py-3">
                      <p
                        className="text-xs font-bold"
                        style={{ color: expired ? "var(--ph-coral)" : "var(--ph-text)" }}
                      >
                        {dueLabel(o.payment_due_at)}
                      </p>
                      {o.payment_due_at && (
                        <p className="text-[11px] text-[var(--ph-text-faint)]">
                          {new Date(o.payment_due_at).toLocaleString("en-GB", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="rounded-full px-2.5 py-1 text-[10px] font-bold"
                        style={{ backgroundColor: st.bg, color: st.color }}
                      >
                        {paymentLabel(o.payment_status)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="text-[11px] font-bold text-[var(--ph-accent)]"
                      >
                        View order
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
      <Card className="overflow-x-auto !p-0">
        <table
          className="w-full min-w-[900px] text-left text-sm"
          style={{ fontFamily: "var(--font-body)" }}
        >
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                  No payments in this list.
                </td>
              </tr>
            )}
            {rows.map((p) => {
              const st = paymentStyle(p.status);
              const pending = ["pending_verification", "pending"].includes(p.status);
              return (
                <tr
                  key={p.id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: "var(--ph-border)" }}
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/orders/${p.order_id}`}
                      className="font-bold text-[var(--ph-text)] hover:underline"
                    >
                      #{p.order_id}
                    </Link>
                    <p className="text-[11px] text-[var(--ph-text-faint)]">
                      Order: {p.order_status}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[var(--ph-text)]">{p.name}</p>
                    <p className="text-[11px] text-[var(--ph-text-faint)]">
                      {p.phone}
                    </p>
                  </td>
                  <td className="px-4 py-3 uppercase text-[var(--ph-text-soft)]">
                    {p.method}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[var(--ph-text)]">
                    {money(p.amount)}
                  </td>
                  <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                    <p className="font-semibold">{p.transaction_id || p.gateway_txn_id || "—"}</p>
                    {p.sender_number && (
                      <p className="text-[11px] text-[var(--ph-text-faint)]">
                        From {p.sender_number}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="rounded-full px-2.5 py-1 text-[10px] font-bold"
                      style={{ backgroundColor: st.bg, color: st.color }}
                    >
                      {paymentLabel(p.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                    {new Date(p.created_at).toLocaleDateString("en-GB")}
                  </td>
                  <td className="px-4 py-3">
                    {pending ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => decide(p, true)}
                          className="rounded-full px-3 py-1.5 text-[11px] font-bold text-[#1E2B2B] disabled:opacity-50"
                          style={{ backgroundColor: "var(--ph-primary)" }}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => decide(p, false)}
                          className="rounded-full border px-3 py-1.5 text-[11px] font-bold text-[var(--ph-coral)] disabled:opacity-50"
                          style={{ borderColor: "var(--ph-border)" }}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <Link
                        href={`/admin/orders/${p.order_id}`}
                        className="text-[11px] font-bold text-[var(--ph-accent)]"
                      >
                        View order
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      )}
    </div>
  );
}
