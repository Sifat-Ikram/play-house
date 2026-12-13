"use client";

import { useCallback, useEffect, useState } from "react";
import { FiDownload } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { useAuth } from "@/provider/AuthProvider";
import { PageHeader, Card, inputClass, inputStyle } from "@/components/admin/AdminUI";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const money = (n) => `BDT ${Number(n || 0).toLocaleString()}`;

const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};

const today = () => new Date().toISOString().slice(0, 10);

export default function AdminReportsPage() {
  const api = useAdminApi();
  const { authFetch } = useAuth();
  const [range, setRange] = useState({ from: firstOfMonth(), to: today() });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = `?from=${range.from}&to=${range.to}`;
      const json = await api(`/admin/reports/profit${q}`);
      setReport(json.data);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, range.from, range.to]);

  useEffect(() => {
    load();
  }, [load]);

  const download = async (type) => {
    setError("");
    try {
      const q = `?from=${range.from}&to=${range.to}`;
      const res = await authFetch(
        `${baseUrl}/admin/reports/export/${type}${q}`,
      );
      if (!res.ok) throw new Error("Could not create the file");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Profit from buying price, customer and financial exports"
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-xs font-bold text-[var(--ph-text)]">
          From
          <input
            type="date"
            value={range.from}
            onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
            className={`${inputClass} mt-1`}
            style={inputStyle}
          />
        </label>
        <label className="text-xs font-bold text-[var(--ph-text)]">
          To
          <input
            type="date"
            value={range.to}
            onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
            className={`${inputClass} mt-1`}
            style={inputStyle}
          />
        </label>
        <button
          type="button"
          onClick={() => download("customers")}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-[var(--ph-text)]"
          style={{ border: "1px solid var(--ph-border)" }}
        >
          <FiDownload /> Customers CSV
        </button>
        <button
          type="button"
          onClick={() => download("financial")}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-[var(--ph-text)]"
          style={{ border: "1px solid var(--ph-border)" }}
        >
          <FiDownload /> Financial CSV
        </button>
      </div>

      {error && (
        <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}

      {loading ? (
        <p className="text-sm text-[var(--ph-text-faint)]">Loading...</p>
      ) : report ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Revenue", money(report.revenue)],
              ["Cost of goods", money(report.cost)],
              ["Gross profit", money(report.profit)],
              ["Orders", report.orders],
            ].map(([label, value]) => (
              <Card key={label}>
                <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                  {label}
                </p>
                <p
                  className="mt-1 text-xl font-semibold text-[var(--ph-text)]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {value}
                </p>
              </Card>
            ))}
          </div>

          <Card className="mt-4 overflow-x-auto !p-0">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr
                  className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
                  style={{ borderColor: "var(--ph-border)" }}
                >
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Units</th>
                  <th className="px-4 py-3">Revenue</th>
                  <th className="px-4 py-3">Cost</th>
                  <th className="px-4 py-3">Profit</th>
                </tr>
              </thead>
              <tbody>
                {report.by_product.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[var(--ph-text-faint)]">
                      No sales in this period.
                    </td>
                  </tr>
                )}
                {report.by_product.map((p) => (
                  <tr
                    key={p.name}
                    className="border-b last:border-b-0"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
                    <td className="px-4 py-3 font-semibold text-[var(--ph-text)]">
                      {p.name}
                    </td>
                    <td className="px-4 py-3 text-[var(--ph-text-soft)]">{p.units}</td>
                    <td className="px-4 py-3 text-[var(--ph-text-soft)]">{money(p.revenue)}</td>
                    <td className="px-4 py-3 text-[var(--ph-text-soft)]">{money(p.cost)}</td>
                    <td className="px-4 py-3 font-semibold" style={{ color: "#1E9C79" }}>
                      {money(p.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      ) : null}
    </div>
  );
}
