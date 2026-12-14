"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiEye,
  FiLink,
  FiX,
} from "react-icons/fi";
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

const blank = {
  name: "",
  contact_name: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  website: "",
  payment_terms: "",
  lead_time_days: "",
  status: "active",
  notes: "",
};

const toForm = (s) => ({
  name: s.name || "",
  contact_name: s.contact_name || "",
  phone: s.phone || "",
  email: s.email || "",
  address: s.address || "",
  city: s.city || "",
  website: s.website || "",
  payment_terms: s.payment_terms || "",
  lead_time_days: s.lead_time_days ?? "",
  status: s.status || "active",
  notes: s.notes || "",
});

const money = (v) => `BDT ${Number(v || 0).toLocaleString("en-BD")}`;

export default function AdminSuppliersPage() {
  const api = useAdminApi();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  const [detail, setDetail] = useState(null);
  const [link, setLink] = useState({
    product_id: "",
    supplier_sku: "",
    cost_price: "",
    is_preferred: false,
  });

  const load = useCallback(async () => {
    try {
      const json = await api(`/admin/suppliers${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setSuppliers(json.data || []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, q]);

  useEffect(() => {
    load();
  }, [load]);

  const loadDetail = async (id) => {
    try {
      const json = await api(`/admin/suppliers/${id}`);
      setDetail(json.data);
      if (products.length === 0) {
        const list = await api("/admin/products");
        setProducts(
          (list.data || []).map((p) => ({ value: p.id, label: p.name })),
        );
      }
    } catch (e) {
      setError(e.message);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const openAdd = () => {
    setEditing(null);
    setForm(blank);
    setError("");
    setOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm(toForm(s));
    setError("");
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("Supplier name is required");
    setBusy(true);
    try {
      await api(`/admin/suppliers${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: form,
      });
      setOpen(false);
      await load();
      if (detail && editing) await loadDetail(editing.id);
      toastSuccess(editing ? "Supplier updated" : "Supplier added");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s) => {
    if (
      !(await confirmAction({
        title: "Delete supplier?",
        text: `Delete "${s.name}"? A supplier with purchase orders cannot be deleted.`,
        confirmText: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await api(`/admin/suppliers/${s.id}`, { method: "DELETE" });
      await load();
      toastSuccess("Supplier deleted");
    } catch (e) {
      setError(e.message);
    }
  };

  const addProduct = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setError("");
    try {
      await api(`/admin/suppliers/${detail.id}/products`, {
        method: "POST",
        body: link,
      });
      setLink({ product_id: "", supplier_sku: "", cost_price: "", is_preferred: false });
      await loadDetail(detail.id);
      toastSuccess("Product linked");
    } catch (err) {
      setError(err.message);
    }
  };

  const unlink = async (productId) => {
    if (!detail) return;
    try {
      await api(`/admin/suppliers/${detail.id}/products/${productId}`, {
        method: "DELETE",
      });
      await loadDetail(detail.id);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Suppliers"
        subtitle="Who supplies your toys, and on what terms"
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-md"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            <FiPlus /> Add Supplier
          </button>
        }
      />

      <div className="mb-4 max-w-sm">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, contact or email"
          className={inputClass}
          style={inputStyle}
        />
      </div>

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Products</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && suppliers.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                  No suppliers yet. Add the shops you buy toys from.
                </td>
              </tr>
            )}
            {suppliers.map((s) => (
              <tr key={s.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--ph-text)]">{s.name}</p>
                  <p className="text-[11px] text-[var(--ph-text-faint)]">
                    {s.city || s.address || "—"}
                  </p>
                </td>
                <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                  <p>{s.contact_name || "—"}</p>
                  <p className="text-[11px]">{s.phone || s.email || ""}</p>
                </td>
                <td className="px-4 py-3">{s.product_count}</td>
                <td className="px-4 py-3">{s.order_count}</td>
                <td className="px-4 py-3">
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: s.status === "active" ? "#DFF5EA" : "#FFE7E3",
                      color: s.status === "active" ? "#1E9C79" : "var(--ph-coral)",
                    }}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => loadDetail(s.id)}
                      aria-label="View supplier"
                      className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--ph-primary-soft)]"
                    >
                      <FiEye />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      aria-label="Edit supplier"
                      className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--ph-primary-soft)]"
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(s)}
                      aria-label="Delete supplier"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ph-coral)] hover:bg-[var(--ph-primary-soft)]"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Add supplier"}
        wide
      >
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Supplier name" required>
              <input value={form.name} onChange={set("name")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Contact person">
              <input value={form.contact_name} onChange={set("contact_name")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Phone">
              <input value={form.phone} onChange={set("phone")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Email">
              <input type="email" value={form.email} onChange={set("email")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="City">
              <input value={form.city} onChange={set("city")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Website">
              <input value={form.website} onChange={set("website")} className={inputClass} style={inputStyle} />
            </Field>
          </div>
          <Field label="Address">
            <input value={form.address} onChange={set("address")} className={inputClass} style={inputStyle} />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Payment terms" hint="Example: 50% advance, rest on delivery.">
              <input value={form.payment_terms} onChange={set("payment_terms")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Lead time (days)">
              <input type="number" min="0" value={form.lead_time_days} onChange={set("lead_time_days")} className={inputClass} style={inputStyle} />
            </Field>
          </div>
          <Field label="Notes">
            <textarea rows={3} value={form.notes} onChange={set("notes")} className={inputClass} style={inputStyle} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.status === "active"}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.checked ? "active" : "inactive" }))}
              style={{ accentColor: "#F5A623" }}
            />
            Active supplier
          </label>

          {error && <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full px-6 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-50"
              style={{ backgroundColor: "var(--ph-primary)" }}
            >
              {busy ? "Saving..." : "Save supplier"}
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
        title={detail ? detail.name : ""}
        wide
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase text-[var(--ph-text-faint)]">Contact</p>
                <p className="text-[var(--ph-text)]">
                  {detail.contact_name || "—"} · {detail.phone || "—"}
                </p>
                <p className="text-[var(--ph-text-soft)]">{detail.email || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-[var(--ph-text-faint)]">Terms</p>
                <p className="text-[var(--ph-text)]">{detail.payment_terms || "—"}</p>
                <p className="text-[var(--ph-text-soft)]">
                  {detail.lead_time_days != null ? `Lead time ${detail.lead_time_days} days` : "Lead time not set"}
                </p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                Products supplied
              </h3>
              {detail.products.length === 0 ? (
                <p className="text-sm text-[var(--ph-text-faint)]">No products linked yet.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {detail.products.map((p) => (
                    <li key={p.product_id} className="flex items-center justify-between gap-2 border-b py-1.5" style={{ borderColor: "var(--ph-border)" }}>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-[var(--ph-text)]">{p.product_name}</span>
                        <span className="text-[11px] text-[var(--ph-text-faint)]">
                          {p.supplier_sku ? `SKU ${p.supplier_sku} · ` : ""}
                          {p.cost_price ? `${money(p.cost_price)} cost · ` : ""}
                          {p.total_stock} in stock
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => unlink(p.product_id)}
                        aria-label="Remove product"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ph-coral)]"
                      >
                        <FiX />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={addProduct} className="mt-3 grid gap-2 sm:grid-cols-4">
                <SearchableSelect
                  options={products}
                  value={link.product_id}
                  onChange={(v) => setLink((l) => ({ ...l, product_id: v }))}
                  placeholder="Product"
                />
                <input
                  value={link.supplier_sku}
                  onChange={(e) => setLink((l) => ({ ...l, supplier_sku: e.target.value }))}
                  placeholder="Their SKU (optional)"
                  className={inputClass}
                  style={inputStyle}
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={link.cost_price}
                  onChange={(e) => setLink((l) => ({ ...l, cost_price: e.target.value }))}
                  placeholder="Cost"
                  className={inputClass}
                  style={inputStyle}
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                  style={{ backgroundColor: "var(--ph-accent)" }}
                >
                  <FiLink /> Link
                </button>
              </form>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                Purchase history
              </h3>
              {detail.orders.length === 0 ? (
                <p className="text-sm text-[var(--ph-text-faint)]">No purchase orders yet.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {detail.orders.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-1.5" style={{ borderColor: "var(--ph-border)" }}>
                      <span className="text-[var(--ph-text)]">
                        #{o.id} {o.reference ? `· ${o.reference}` : ""} · {o.units_received}/{o.units_ordered} units
                      </span>
                      <span className="text-[11px] font-bold uppercase text-[var(--ph-text-soft)]">
                        {o.status} · {money(o.total_cost)}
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
