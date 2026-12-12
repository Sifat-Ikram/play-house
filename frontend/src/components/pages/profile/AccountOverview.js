"use client";

import Link from "next/link";
import { FiPackage, FiTruck, FiCheckCircle, FiPieChart } from "react-icons/fi";
import {
  orderStatusStyle,
  orderStatusLabel,
  paymentStatusStyle,
  paymentStatusLabel,
} from "@/components/pages/orders/statusUi";

const Stat = ({ icon: Icon, label, value, accent }) => (
  <div
    className="rounded-[20px] border bg-[var(--ph-surface)] p-4"
    style={{ borderColor: "var(--ph-border)" }}
  >
    <div className="mb-2 flex items-center gap-2">
      <span
        className="flex h-8 w-8 items-center justify-center rounded-full text-sm"
        style={{ backgroundColor: accent, color: "#1E2B2B" }}
      >
        <Icon />
      </span>
      <p
        className="text-[11px] font-bold uppercase tracking-wide text-[var(--ph-text-faint)]"
        style={{ fontFamily: "var(--font-body)" }}
      >
        {label}
      </p>
    </div>
    <p
      className="text-xl font-semibold text-[var(--ph-text)]"
      style={{ fontFamily: "var(--font-display)" }}
    >
      {value}
    </p>
  </div>
);

export default function AccountOverview({ dashboard, onTab }) {
  const stats = dashboard?.stats || {};
  const recent = dashboard?.recent_orders || [];
  const addresses = dashboard?.addresses || [];
  const defaultAddress = addresses.find((a) => a.is_default) || addresses[0];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={FiPackage}
          label="Total orders"
          value={stats.total_orders ?? 0}
          accent="var(--ph-primary-soft)"
        />
        <Stat
          icon={FiTruck}
          label="Active"
          value={stats.active_orders ?? 0}
          accent="#E4E0FF"
        />
        <Stat
          icon={FiCheckCircle}
          label="Delivered"
          value={stats.delivered_orders ?? 0}
          accent="#DFF5EA"
        />
        <Stat
          icon={FiPieChart}
          label="Total spent"
          value={`BDT ${Number(stats.total_spent || 0).toLocaleString()}`}
          accent="#DDEBFF"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div
          className="rounded-[24px] border bg-[var(--ph-surface)] p-5 sm:p-6 lg:col-span-2"
          style={{ borderColor: "var(--ph-border)" }}
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2
              className="text-base font-semibold text-[var(--ph-text)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Recent orders
            </h2>
            <button
              type="button"
              onClick={() => onTab("orders")}
              className="text-xs font-bold"
              style={{ color: "var(--ph-accent)", fontFamily: "var(--font-body)" }}
            >
              View all
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="py-8 text-center">
              <p
                className="text-sm text-[var(--ph-text-soft)]"
                style={{ fontFamily: "var(--font-body)" }}
              >
                You have not placed an order yet.
              </p>
              <Link
                href="/product"
                className="mt-4 inline-block rounded-full px-5 py-2.5 text-sm font-bold text-white"
                style={{ backgroundColor: "var(--ph-accent)" }}
              >
                Browse toys
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recent.map((order) => {
                const st = orderStatusStyle(order.status);
                return (
                  <Link
                    key={order.id}
                    href={`/orders/${order.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 transition-colors hover:bg-[var(--ph-bg)]"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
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
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className="rounded-full px-3 py-1 text-[11px] font-bold"
                        style={{ backgroundColor: st.bg, color: st.color }}
                      >
                        {orderStatusLabel(order.status)}
                      </span>
                      <span
                        className="text-sm font-bold text-[var(--ph-text)]"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        BDT {Number(order.total).toLocaleString()}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div
            className="rounded-[24px] border bg-[var(--ph-surface)] p-5 sm:p-6"
            style={{ borderColor: "var(--ph-border)" }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2
                className="text-base font-semibold text-[var(--ph-text)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Default address
              </h2>
              <button
                type="button"
                onClick={() => onTab("addresses")}
                className="text-xs font-bold"
                style={{
                  color: "var(--ph-accent)",
                  fontFamily: "var(--font-body)",
                }}
              >
                Manage
              </button>
            </div>
            {defaultAddress ? (
              <div
                className="text-sm text-[var(--ph-text-soft)]"
                style={{ fontFamily: "var(--font-body)" }}
              >
                <p className="font-bold text-[var(--ph-text)]">
                  {defaultAddress.label}
                </p>
                <p>{defaultAddress.name} · {defaultAddress.phone}</p>
                <p>
                  {defaultAddress.address}, {defaultAddress.city}
                </p>
              </div>
            ) : (
              <p
                className="text-sm text-[var(--ph-text-faint)]"
                style={{ fontFamily: "var(--font-body)" }}
              >
                No saved address yet. Add one to check out faster.
              </p>
            )}
          </div>

          <div
            className="rounded-[24px] border bg-[var(--ph-surface)] p-5 sm:p-6"
            style={{ borderColor: "var(--ph-border)" }}
          >
            <h2
              className="mb-2 text-base font-semibold text-[var(--ph-text)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Payment snapshot
            </h2>
            <p
              className="text-xs text-[var(--ph-text-soft)]"
              style={{ fontFamily: "var(--font-body)" }}
            >
              {recent[0]
                ? `Latest order payment: `
                : "Payment status will appear here after your first order."}
              {recent[0] && (
                <span
                  className="ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: paymentStatusStyle(recent[0].payment_status)
                      .bg,
                    color: paymentStatusStyle(recent[0].payment_status).color,
                  }}
                >
                  {paymentStatusLabel(recent[0].payment_status)}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
