"use client";

import { useCallback, useEffect, useState } from "react";
import { FiPlus, FiTrash2, FiEdit2 } from "react-icons/fi";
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
  title: "",
  slug: "",
  description: "",
  discount_percent: 0,
  is_active: true,
  items: [],
};

export default function AdminBundlesPage() {
  const api = useAdminApi();
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [list, productList] = await Promise.all([
        api("/admin/bundles"),
        api("/admin/products"),
      ]);
      setRows(list.data || []);
      setProducts(
        (productList.data || []).map((product) => ({
          value: product.id,
          label: product.name,
        })),
      );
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

  const set = (key) => (e) =>
    setForm((current) => ({ ...current, [key]: e.target.value }));

  const nameOf = (id) => products.find((p) => String(p.value) === String(id))?.label || `#${id}`;

  const openAdd = () => {
    setEditing(null);
    setForm(blank);
    setError("");
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      title: row.title || "",
      slug: row.slug || "",
      description: row.description || "",
      discount_percent: row.discount_percent ?? 0,
      is_active: row.is_active !== false,
      items: row.items || [],
    });
    setError("");
    setOpen(true);
  };

  const addItem = (productId) => {
    const id = Number(productId);
    if (!id) return;
    setForm((current) =>
      current.items.some((item) => item.product_id === id)
        ? current
        : { ...current, items: [...current.items, { product_id: id, quantity: 1 }] },
    );
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (form.items.length === 0) {
      setError("Add at least one toy to the bundle");
      return;
    }
    try {
      await api(`/admin/bundles${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: form,
      });
      setOpen(false);
      await load();
      toastSuccess(editing ? "Bundle updated" : "Bundle added");
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (row) => {
    if (
      !(await confirmAction({
        title: "Delete bundle?",
        text: `Delete "${row.title}"?`,
        confirmText: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await api(`/admin/bundles/${row.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Bundles"
        subtitle="Toy sets sold together at a lower price"
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            <FiPlus /> Add bundle
          </button>
        }
      />

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <th className="px-4 py-3">Bundle</th>
              <th className="px-4 py-3">Toys</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-[var(--ph-text-faint)]">Loading...</td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-[var(--ph-text-faint)]">No bundles yet.</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--ph-text)]">{row.title}</p>
                  <p className="text-[11px] text-[var(--ph-text-faint)]">/{row.slug}</p>
                </td>
                <td className="px-4 py-3">{row.item_count}</td>
                <td className="px-4 py-3">{Number(row.discount_percent)}%</td>
                <td className="px-4 py-3">{row.is_active ? "yes" : "no"}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(row)} aria-label="Edit" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--ph-primary-soft)]">
                      <FiEdit2 />
                    </button>
                    <button type="button" onClick={() => remove(row)} aria-label="Delete" className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ph-coral)]">
                      <FiTrash2 />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit bundle" : "Add bundle"} wide>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" required>
              <input value={form.title} onChange={set("title")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Slug" hint="Leave empty to make it from the title">
              <input value={form.slug} onChange={set("slug")} className={inputClass} style={inputStyle} />
            </Field>
          </div>
          <Field label="Description">
            <textarea rows={2} value={form.description} onChange={set("description")} className={inputClass} style={inputStyle} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Discount %">
              <input type="number" min="0" max="100" value={form.discount_percent} onChange={set("discount_percent")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Active">
              <label className="flex items-center gap-2 pt-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((current) => ({ ...current, is_active: e.target.checked }))}
                  style={{ accentColor: "#F5A623" }}
                />
                Show on the site
              </label>
            </Field>
          </div>

          <Field label="Toys in this bundle">
            <SearchableSelect
              options={products.filter(
                (p) => !form.items.some((item) => item.product_id === Number(p.value)),
              )}
              value=""
              onChange={addItem}
              placeholder="Add a toy"
            />
            <ul className="mt-2 space-y-1.5">
              {form.items.map((item) => (
                <li key={item.product_id} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{nameOf(item.product_id)}</span>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        items: current.items.map((row) =>
                          row.product_id === item.product_id
                            ? { ...row, quantity: Number(e.target.value) || 1 }
                            : row,
                        ),
                      }))
                    }
                    className="w-20 rounded-lg border px-2 py-1 text-sm"
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        items: current.items.filter((row) => row.product_id !== item.product_id),
                      }))
                    }
                    aria-label="Remove"
                    className="text-[var(--ph-coral)]"
                  >
                    <FiTrash2 />
                  </button>
                </li>
              ))}
            </ul>
          </Field>

          {error && <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}
          <button type="submit" className="rounded-full px-6 py-2.5 text-sm font-bold text-white" style={{ backgroundColor: "var(--ph-accent)" }}>
            {editing ? "Save bundle" : "Add bundle"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
