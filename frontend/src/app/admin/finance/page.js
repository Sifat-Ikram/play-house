"use client";

import { useCallback, useEffect, useState } from "react";
import useAdminApi from "@/components/admin/useAdminApi";
import { PageHeader, Card, inputClass, inputStyle } from "@/components/admin/AdminUI";

const money = (v) => `BDT ${Number(v || 0).toLocaleString("en-BD")}`;

const Box = ({ label, value, hint, strong = false }) => (
  <div
    className="rounded-2xl border p-4"
    style={{
      borderColor: "var(--ph-border)",
      backgroundColor: strong ? "var(--ph-primary-soft)" : "var(--ph-surface)",
    }}
  >
    <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
      {label}
    </p>
    <p className="mt-1 text-lg font-semibold text-[var(--ph-text)]">{value}</p>
    {hint && <p className="mt-0.5 text-[11px] text-[var(--ph-text-soft)]">{hint}</p>}
  </div>
);

export default function AdminFinancePage() {
  const api = useAdminApi();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState(null);
  const [audit, setAudit] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const qs = [from && `from=${from}`, to && `to=${to}`].filter(Boolean).join("&");
      const [money_json, log] = await Promise.all([
        api(`/admin/reports/financial${qs ? `?${qs}` : ""}`),
        api("/admin/audit?limit=50"),
      ]);
      setData(money_json.data);
      setAudit(log.data || []);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [api, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Finance"
        subtitle="Money in, money out, and who changed what"
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <label className="text-xs font-bold text-[var(--ph-text-soft)]">
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`${inputClass} mt-1`} style={inputStyle} />
        </label>
        <label className="text-xs font-bold text-[var(--ph-text-soft)]">
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`${inputClass} mt-1`} style={inputStyle} />
        </label>
      </div>

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Box label="Revenue" value={money(data.revenue)} hint={`${data.orders} orders · ${data.units} units`} />
            <Box label="Product cost" value={money(data.product_cost)} hint="Cost of the goods sold" />
            <Box label="Gross profit" value={money(data.gross_profit)} hint="Revenue minus product cost" strong />
            <Box label="Net profit" value={money(data.net_profit)} hint="After refunds and expenses" strong />
            <Box label="Discounts" value={money(data.discounts)} />
            <Box label="Refunds" value={money(data.refunds)} />
            <Box label="Shipping collected" value={money(data.shipping)} hint="Not shop income" />
            <Box label="VAT collected" value={money(data.vat)} hint="Not shop income" />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                Expenses by category
              </h2>
              {data.expenses_by_category.length === 0 ? (
                <p className="text-sm text-[var(--ph-text-faint)]">No expenses in this range.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {data.expenses_by_category.map((c) => (
                    <li key={c.category} className="flex justify-between border-b py-1" style={{ borderColor: "var(--ph-border)" }}>
                      <span className="text-[var(--ph-text)]">{c.category}</span>
                      <span className="font-semibold">{money(c.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-sm font-bold text-[var(--ph-text)]">
                Total expenses: {money(data.expenses)}
              </p>
            </Card>

            <Card>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                How each number is built
              </h2>
              <ul className="space-y-1.5 text-xs text-[var(--ph-text-soft)]">
                <li>Revenue: quantity × selling price on paid lines.</li>
                <li>Product cost: quantity × buying price on the same lines.</li>
                <li>Gross profit: revenue − product cost.</li>
                <li>Net profit: gross profit − refunds − expenses.</li>
                <li>Cancelled, returned and refunded orders are left out of revenue.</li>
                <li>Shipping and VAT are shown apart because they are not income.</li>
              </ul>
            </Card>
          </div>
        </>
      )}

      <Card className="mt-4 overflow-x-auto !p-0">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]" style={{ borderColor: "var(--ph-border)" }}>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Who</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
            </tr>
          </thead>
          <tbody>
            {audit.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-[var(--ph-text-faint)]">
                  No admin actions logged yet.
                </td>
              </tr>
            )}
            {audit.map((row) => (
              <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                <td className="px-4 py-2 text-[var(--ph-text-soft)]">
                  {String(row.created_at).slice(0, 16).replace("T", " ")}
                </td>
                <td className="px-4 py-2">{row.admin_name || row.admin_email || "—"}</td>
                <td className="px-4 py-2 font-semibold text-[var(--ph-text)]">{row.action}</td>
                <td className="px-4 py-2 text-[var(--ph-text-soft)]">
                  {row.target_type}
                  {row.target_id ? ` #${row.target_id}` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
