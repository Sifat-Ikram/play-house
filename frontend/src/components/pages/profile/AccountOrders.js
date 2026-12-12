"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Swal from "@/lib/swal";
import { FiRepeat, FiChevronRight } from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";
import { useCart } from "@/provider/CartProvider";
import {
  orderStatusStyle,
  orderStatusLabel,
  paymentStatusStyle,
  paymentStatusLabel,
} from "@/components/pages/orders/statusUi";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "delivered", label: "Delivered" },
  { key: "closed", label: "Cancelled / Returned" },
];

const ACTIVE = ["pending", "confirmed", "shipped", "return_requested"];
const CLOSED = ["cancelled", "returned", "refunded"];

export default function AccountOrders() {
  const { authFetch } = useAuth();
  const { refreshCart, openCart } = useCart();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await authFetch(`${baseUrl}/orders/mine`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not load orders");
      setOrders(json.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    if (filter === "active") return orders.filter((o) => ACTIVE.includes(o.status));
    if (filter === "delivered") return orders.filter((o) => o.status === "delivered");
    if (filter === "closed") return orders.filter((o) => CLOSED.includes(o.status));
    return orders;
  }, [orders, filter]);

  const reorder = async (order) => {
    setBusyId(order.id);
    try {
      const res = await authFetch(`${baseUrl}/orders/${order.id}/reorder`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not add items");

      await refreshCart();
      const skipped = json.data?.skipped || [];
      await Swal.fire({
        icon: "success",
        title: "Added to your cart",
        text: skipped.length
          ? `Some items are out of stock and were skipped: ${skipped.join(", ")}`
          : "The items from this order are now in your cart.",
        confirmButtonColor: "#F5A623",
      });
      openCart();
    } catch (e) {
      Swal.fire({
        icon: "error",
        title: "Could not reorder",
        text: e.message,
        confirmButtonColor: "#F5A623",
      });
    } finally {
      setBusyId(null);
    }
  };

  if (loading)
    return (
      <p className="py-8 text-center text-sm text-[var(--ph-text-faint)]">
        Loading orders...
      </p>
    );

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className="rounded-full border px-4 py-1.5 text-xs font-bold transition-colors"
            style={{
              borderColor:
                filter === f.key ? "var(--ph-primary)" : "var(--ph-border)",
              backgroundColor:
                filter === f.key ? "var(--ph-primary-soft)" : "transparent",
              color: "var(--ph-text)",
              fontFamily: "var(--font-body)",
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}

      {visible.length === 0 ? (
        <div
          className="rounded-[20px] border py-10 text-center"
          style={{ borderColor: "var(--ph-border)" }}
        >
          <p
            className="text-sm text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            No orders in this list.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((order) => {
            const st = orderStatusStyle(order.status);
            const pay = paymentStatusStyle(order.payment_status);
            const canReorder = order.status !== "cancelled";
            return (
              <div
                key={order.id}
                className="rounded-2xl border bg-[var(--ph-surface)] p-4 sm:p-5"
                style={{ borderColor: "var(--ph-border)" }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p
                      className="text-sm font-bold text-[var(--ph-text)]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Order #{order.id}
                    </p>
                    <p
                      className="text-[11px] text-[var(--ph-text-faint)]"
                      style={{ fontFamily: "var(--font-body)" }}
                    >
                      {new Date(order.created_at).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                      {order.item_count ? ` · ${order.item_count} item(s)` : ""}
                      {order.payment_method
                        ? ` · ${String(order.payment_method).toUpperCase()}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {order.payment_status && (
                      <span
                        className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
                        style={{ backgroundColor: pay.bg, color: pay.color }}
                      >
                        {paymentStatusLabel(order.payment_status)}
                      </span>
                    )}
                    <span
                      className="rounded-full px-3 py-1 text-[11px] font-bold"
                      style={{ backgroundColor: st.bg, color: st.color }}
                    >
                      {orderStatusLabel(order.status)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p
                    className="text-base font-bold text-[var(--ph-text)]"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    BDT {Number(order.total).toLocaleString()}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {canReorder && (
                      <button
                        type="button"
                        onClick={() => reorder(order)}
                        disabled={busyId === order.id}
                        className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold text-[var(--ph-text)] disabled:opacity-60"
                        style={{
                          borderColor: "var(--ph-border)",
                          fontFamily: "var(--font-body)",
                        }}
                      >
                        <FiRepeat /> {busyId === order.id ? "Adding..." : "Buy again"}
                      </button>
                    )}
                    <Link
                      href={`/orders/${order.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-[#1E2B2B]"
                      style={{
                        backgroundColor: "var(--ph-primary)",
                        fontFamily: "var(--font-body)",
                      }}
                    >
                      Details <FiChevronRight />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
