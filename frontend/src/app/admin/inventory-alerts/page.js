"use client";

import { useCallback, useEffect, useState } from "react";
import { FiRefreshCw, FiSliders } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { toastSuccess } from "@/lib/swal";
import {
  PageHeader,
  Card,
  Modal,
  Field,
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

export default function AdminInventoryAlertsPage() {
  const api = useAdminApi();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [target, setTarget] = useState(null);
  const [change, setChange] = useState("");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const json = await api("/admin/inventory-alerts");
      setRows(json.data || []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdjust = async (row) => {
    setTarget(row);
    setChange("");
    setNote("");
    setHistory([]);
    setError("");
    try {
      const json = await api(`/admin/inventory/${row.inventory_id}/movements`);
      setHistory(json.data || []);
    } catch (e) {
      setError(e.message);
    }
  };

  const saveAdjust = async (e) => {
    e.preventDefault();
    if (!target) return;
    setBusy(true);
    setError("");
    try {
      await api(`/admin/inventory/${target.inventory_id}/adjust`, {
        method: "POST",
        body: { change: Number(change), note },
      });
      await load();
      await openAdjust(target);
      toastSuccess("Stock updated");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Inventory Alerts"
        subtitle="Low and out-of-stock variants, with a reorder suggestion"
        action={
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold"
            style={{ borderColor: "var(--ph-border)" }}
          >
            <FiRefreshCw /> Refresh
          </button>
        }
      />

      <p className="mb-4 text-xs text-[var(--ph-text-soft)]">
        A variant shows here when its stock is at or below its limit. The limit
        comes from the variant, or from Store Settings, or 5 by default. The
        suggestion uses the last 30 days of sales.
      </p>

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Limit</th>
              <th className="px-4 py-3">Sold (30 days)</th>
              <th className="px-4 py-3">Suggested</th>
              <th className="px-4 py-3">Adjust</th>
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
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                  Every variant is above its limit.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.inventory_id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--ph-text)]">{row.product_name}</p>
                  <p className="text-[11px] text-[var(--ph-text-faint)]">{row.color_name || "Default"}</p>
                </td>
                <td className="px-4 py-3 font-mono text-xs">{row.sku || "—"}</td>
                <td className="px-4 py-3">
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: Number(row.stock_quantity) === 0 ? "#FFE7E3" : "#FFF3D6",
                      color: Number(row.stock_quantity) === 0 ? "var(--ph-coral)" : "#B97A0A",
                    }}
                  >
                    {row.stock_quantity}
                  </span>
                </td>
                <td className="px-4 py-3">{row.threshold}</td>
                <td className="px-4 py-3">{row.sold_30d}</td>
                <td className="px-4 py-3 font-semibold">{row.suggested_reorder}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => openAdjust(row)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
                    <FiSliders /> Change stock
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={target ? `${target.product_name} · ${target.color_name || "Default"}` : ""}
      >
        {target && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ph-text-soft)]">
              Current stock: <b>{target.stock_quantity}</b> · SKU {target.sku || "—"}
            </p>

            <form onSubmit={saveAdjust} className="space-y-3">
              <Field label="Change" required hint="Use a minus sign to take stock out. Example: -2 or 10.">
                <input
                  type="number"
                  value={change}
                  onChange={(e) => setChange(e.target.value)}
                  className={inputClass}
                  style={inputStyle}
                />
              </Field>
              <Field label="Reason">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Damaged, stock count fix, sample"
                  className={inputClass}
                  style={inputStyle}
                />
              </Field>
              {error && <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}
              <button
                type="submit"
                disabled={busy}
                className="rounded-full px-5 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-50"
                style={{ backgroundColor: "var(--ph-primary)" }}
              >
                {busy ? "Saving..." : "Save change"}
              </button>
            </form>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                Stock history
              </h3>
              {history.length === 0 ? (
                <p className="text-sm text-[var(--ph-text-faint)]">No stock changes yet.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {history.map((h) => (
                    <li key={h.id} className="flex justify-between gap-2 border-b py-1" style={{ borderColor: "var(--ph-border)" }}>
                      <span className="text-[var(--ph-text)]">
                        {Number(h.change) > 0 ? "+" : ""}
                        {h.change} · {h.reason}
                        {h.note ? ` · ${h.note}` : ""}
                      </span>
                      <span className="text-[var(--ph-text-faint)]">
                        {String(h.created_at).slice(0, 16).replace("T", " ")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
