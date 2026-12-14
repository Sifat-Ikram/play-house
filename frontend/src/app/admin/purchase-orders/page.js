"use client";

import { useCallback, useEffect, useState } from "react";
import { FiPlus, FiEye, FiTrash2, FiPackage } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { confirmAction, toastSuccess } from "@/lib/swal";
import {
  PageHeader,
  Card,
  Modal,
  Field,
  SearchableSelect,
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

const STATUSES = ["", "ordered", "partial", "received", "cancelled"];

const money = (v) => `BDT ${Number(v || 0).toLocaleString("en-BD")}`;

const colour = (status) =>
  ({
    ordered: "#FFF3D6",
    partial: "#E8F0FE",
    received: "#DFF5EA",
    cancelled: "#FFE7E3",
    draft: "#F2F2F2",
  })[status] || "#F2F2F2";

export default function AdminPurchaseOrdersPage() {
  const api = useAdminApi();
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [head, setHead] = useState({
    supplier_id: "",
    reference: "",
    expected_date: "",
    notes: "",
  });
  const [lines, setLines] = useState([]);

  const [detail, setDetail] = useState(null);
  const [receive, setReceive] = useState({});

  const load = useCallback(async () => {
    try {
      const json = await api(`/admin/purchase-orders${status ? `?status=${status}` : ""}`);
      setOrders(json.data || []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, status]);

  useEffect(() => {
    load();
  }, [load]);

  const loadBasics = async () => {
    const [s, p] = await Promise.all([api("/admin/suppliers"), api("/admin/products")]);
    setSuppliers(
      (s.data || []).map((row) => ({
        value: row.id,
        label: `${row.name}${row.status === "inactive" ? " (inactive)" : ""}`,
      })),
    );
    setProducts((p.data || []).map((row) => ({ value: row.id, label: row.name })));
  };

  const openNew = async () => {
    setHead({ supplier_id: "", reference: "", expected_date: "", notes: "" });
    setLines([]);
    setError("");
    setOpen(true);
    try {
      await loadBasics();
    } catch (e) {
      setError(e.message);
    }
  };

  const addLine = () => {
    setLines((rows) => [
      ...rows,
      { product_id: "", inventory_id: "", quantity_ordered: "", unit_cost: "", variants: [] },
    ]);
  };

  const setLine = (index, patch) =>
    setLines((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const chooseProduct = async (index, productId) => {
    setLine(index, { product_id: productId, inventory_id: "", variants: [] });
    try {
      const json = await api(`/admin/products/${productId}`);
      const variants = (json.data?.inventory || []).map((inv) => ({
        value: inv.id,
        label: `${inv.color_name || "Default"} · SKU ${inv.sku || "—"} · ${inv.stock_quantity} in stock`,
      }));
      setLine(index, { product_id: productId, variants });
    } catch (e) {
      setError(e.message);
    }
  };

  const removeLine = (index) =>
    setLines((rows) => rows.filter((_, i) => i !== index));

  const total = lines.reduce(
    (sum, l) => sum + Number(l.quantity_ordered || 0) * Number(l.unit_cost || 0),
    0,
  );

  const create = async (e) => {
    e.preventDefault();
    setError("");
    if (!head.supplier_id) return setError("Choose a supplier");
    if (lines.length === 0) return setError("Add at least one product line");
    if (lines.some((l) => !l.inventory_id || Number(l.quantity_ordered) <= 0)) {
      return setError("Every line needs a variant and a quantity above zero");
    }

    setBusy(true);
    try {
      await api("/admin/purchase-orders", {
        method: "POST",
        body: {
          ...head,
          items: lines.map((l) => ({
            inventory_id: l.inventory_id,
            quantity_ordered: Number(l.quantity_ordered),
            unit_cost: Number(l.unit_cost || 0),
          })),
        },
      });
      setOpen(false);
      await load();
      toastSuccess("Purchase order created");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openDetail = async (id) => {
    try {
      const json = await api(`/admin/purchase-orders/${id}`);
      setDetail(json.data);
      setReceive({});
    } catch (e) {
      setError(e.message);
    }
  };

  const sendReceive = async () => {
    if (!detail) return;
    const items = Object.entries(receive)
      .map(([itemId, qty]) => ({ item_id: Number(itemId), quantity: Number(qty) }))
      .filter((row) => row.quantity > 0);

    if (items.length === 0) return setError("Enter an arrived quantity first");

    setBusy(true);
    setError("");
    try {
      await api(`/admin/purchase-orders/${detail.id}/receive`, {
        method: "POST",
        body: { items },
      });
      await openDetail(detail.id);
      await load();
      toastSuccess("Goods received and stock updated");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const cancelOrder = async () => {
    if (!detail) return;
    if (
      !(await confirmAction({
        title: "Cancel purchase order?",
        text: "Only an order with nothing received can be cancelled.",
        confirmText: "Cancel order",
        danger: true,
      }))
    )
      return;
    try {
      await api(`/admin/purchase-orders/${detail.id}/cancel`, { method: "POST" });
      await openDetail(detail.id);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Purchase Orders"
        subtitle="Order stock from suppliers and receive it into the shop"
        action={
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-md"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            <FiPlus /> New Purchase Order
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s || "all"}
            type="button"
            onClick={() => setStatus(s)}
            className="rounded-full border px-4 py-1.5 text-xs font-bold capitalize"
            style={{
              borderColor: "var(--ph-border)",
              backgroundColor: status === s ? "var(--ph-primary)" : "transparent",
              color: "var(--ph-text)",
            }}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Expected</th>
              <th className="px-4 py-3">Units</th>
              <th className="px-4 py-3">Cost</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Open</th>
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
            {!loading && orders.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                  No purchase orders yet.
                </td>
              </tr>
            )}
            {orders.map((o) => (
              <tr key={o.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--ph-text)]">#{o.id}</p>
                  <p className="text-[11px] text-[var(--ph-text-faint)]">{o.reference || "—"}</p>
                </td>
                <td className="px-4 py-3 text-[var(--ph-text)]">{o.supplier_name}</td>
                <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                  {o.expected_date ? String(o.expected_date).slice(0, 10) : "—"}
                </td>
                <td className="px-4 py-3">
                  {o.units_received}/{o.units_ordered}
                </td>
                <td className="px-4 py-3">{money(o.total_cost)}</td>
                <td className="px-4 py-3">
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold capitalize"
                    style={{ backgroundColor: colour(o.status) }}
                  >
                    {o.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => openDetail(o.id)}
                    aria-label="Open purchase order"
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--ph-primary-soft)]"
                  >
                    <FiEye />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="New purchase order" wide>
        <form onSubmit={create} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Supplier" required>
              <SearchableSelect
                options={suppliers}
                value={head.supplier_id}
                onChange={(v) => setHead((h) => ({ ...h, supplier_id: v }))}
                placeholder="Choose supplier"
              />
            </Field>
            <Field label="Reference" hint="Their invoice or order number.">
              <input
                value={head.reference}
                onChange={(e) => setHead((h) => ({ ...h, reference: e.target.value }))}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <Field label="Expected date">
              <input
                type="date"
                value={head.expected_date}
                onChange={(e) => setHead((h) => ({ ...h, expected_date: e.target.value }))}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <Field label="Notes">
              <input
                value={head.notes}
                onChange={(e) => setHead((h) => ({ ...h, notes: e.target.value }))}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                Products
              </h3>
              <button
                type="button"
                onClick={addLine}
                className="rounded-full border px-3 py-1.5 text-xs font-bold"
                style={{ borderColor: "var(--ph-border)" }}
              >
                + Add line
              </button>
            </div>

            {lines.length === 0 && (
              <p className="text-sm text-[var(--ph-text-faint)]">
                Add the toys you are ordering. Stock changes only when you receive them.
              </p>
            )}

            <div className="space-y-2">
              {lines.map((line, index) => (
                <div key={index} className="grid gap-2 rounded-xl border p-2 sm:grid-cols-5" style={{ borderColor: "var(--ph-border)" }}>
                  <SearchableSelect
                    options={products}
                    value={line.product_id}
                    onChange={(v) => chooseProduct(index, v)}
                    placeholder="Product"
                  />
                  <SearchableSelect
                    options={line.variants}
                    value={line.inventory_id}
                    onChange={(v) => setLine(index, { inventory_id: v })}
                    placeholder="Variant"
                  />
                  <input
                    type="number"
                    min="1"
                    value={line.quantity_ordered}
                    onChange={(e) => setLine(index, { quantity_ordered: e.target.value })}
                    placeholder="Qty"
                    className={inputClass}
                    style={inputStyle}
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.unit_cost}
                    onChange={(e) => setLine(index, { unit_cost: e.target.value })}
                    placeholder="Unit cost"
                    className={inputClass}
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => removeLine(index)}
                    className="flex items-center justify-center rounded-xl border text-[var(--ph-coral)]"
                    style={{ borderColor: "var(--ph-border)" }}
                    aria-label="Remove line"
                  >
                    <FiTrash2 />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <p className="text-sm font-bold text-[var(--ph-text)]">Order cost: {money(total)}</p>
          {error && <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full px-6 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-50"
              style={{ backgroundColor: "var(--ph-primary)" }}
            >
              {busy ? "Saving..." : "Create order"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full border px-6 py-2.5 text-sm font-bold text-[var(--ph-text)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Purchase order #${detail.id}` : ""}
        wide
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-[var(--ph-text)]">
                {detail.supplier_name} · {detail.reference || "no reference"}
              </p>
              <span
                className="rounded-full px-2.5 py-1 text-[11px] font-bold capitalize"
                style={{ backgroundColor: colour(detail.status) }}
              >
                {detail.status}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="text-[11px] uppercase text-[var(--ph-text-faint)]">
                    <th className="py-2">Product</th>
                    <th className="py-2">Ordered</th>
                    <th className="py-2">Received</th>
                    <th className="py-2">Cost</th>
                    <th className="py-2">Arrived now</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((item) => (
                    <tr key={item.id} className="border-t" style={{ borderColor: "var(--ph-border)" }}>
                      <td className="py-2">
                        <p className="font-semibold text-[var(--ph-text)]">{item.product_name}</p>
                        <p className="text-[11px] text-[var(--ph-text-faint)]">
                          {item.color_name || "Default"} · SKU {item.sku || "—"}
                        </p>
                      </td>
                      <td className="py-2">{item.quantity_ordered}</td>
                      <td className="py-2">{item.quantity_received}</td>
                      <td className="py-2">{money(item.unit_cost)}</td>
                      <td className="py-2">
                        <input
                          type="number"
                          min="0"
                          max={item.quantity_ordered - item.quantity_received}
                          value={receive[item.id] ?? ""}
                          onChange={(e) =>
                            setReceive((r) => ({ ...r, [item.id]: e.target.value }))
                          }
                          placeholder="0"
                          className={`${inputClass} max-w-[90px]`}
                          style={inputStyle}
                          disabled={detail.status === "received" || detail.status === "cancelled"}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {error && <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={sendReceive}
                disabled={busy || detail.status === "received" || detail.status === "cancelled"}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40"
                style={{ backgroundColor: "var(--ph-accent)" }}
              >
                <FiPackage /> {busy ? "Saving..." : "Receive goods"}
              </button>
              <button
                type="button"
                onClick={cancelOrder}
                disabled={detail.status === "received" || detail.status === "cancelled"}
                className="rounded-full border px-5 py-2.5 text-sm font-bold text-[var(--ph-coral)] disabled:opacity-40"
                style={{ borderColor: "var(--ph-border)" }}
              >
                Cancel order
              </button>
            </div>
            <p className="text-[11px] text-[var(--ph-text-faint)]">
              Stock goes up only when you press Receive goods. Each receive writes a stock history row.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
