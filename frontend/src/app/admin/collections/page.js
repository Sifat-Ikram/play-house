"use client";

import { useCallback, useEffect, useState } from "react";
import { FiPlus, FiTrash2, FiEdit2, FiX } from "react-icons/fi";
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
  image_url: "",
  sort_order: 0,
  is_active: true,
  product_ids: [],
};

export default function AdminCollectionsPage() {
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
        api("/admin/collections"),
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
      image_url: row.image_url || "",
      sort_order: row.sort_order ?? 0,
      is_active: row.is_active !== false,
      product_ids: row.product_ids || [],
    });
    setError("");
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api(`/admin/collections${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: form,
      });
      setOpen(false);
      await load();
      toastSuccess(editing ? "Collection updated" : "Collection added");
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (row) => {
    if (
      !(await confirmAction({
        title: "Delete collection?",
        text: `Delete "${row.title}"?`,
        confirmText: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await api(`/admin/collections/${row.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Collections"
        subtitle="Curated toy groups and landing pages"
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            <FiPlus /> Add collection
          </button>
        }
      />

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Toys</th>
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
                <td colSpan={5} className="px-4 py-6 text-center text-[var(--ph-text-faint)]">
                  No collections yet.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--ph-text)]">{row.title}</p>
                  <p className="text-[11px] text-[var(--ph-text-faint)]">{row.description}</p>
                </td>
                <td className="px-4 py-3 text-[var(--ph-text-soft)]">/{row.slug}</td>
                <td className="px-4 py-3">{row.product_count}</td>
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

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit collection" : "Add collection"} wide>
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
            <textarea rows={3} value={form.description} onChange={set("description")} className={inputClass} style={inputStyle} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Image URL">
              <input value={form.image_url} onChange={set("image_url")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Sort order">
              <input type="number" value={form.sort_order} onChange={set("sort_order")} className={inputClass} style={inputStyle} />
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

          <Field label="Toys in this collection">
            <SearchableSelect
              options={products.filter((p) => !form.product_ids.includes(p.value))}
              value=""
              onChange={(value) =>
                setForm((current) => ({
                  ...current,
                  product_ids: [...current.product_ids, Number(value)],
                }))
              }
              placeholder="Add a toy"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {form.product_ids.map((id) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                  style={{ backgroundColor: "var(--ph-primary-soft)", color: "var(--ph-primary-dark)" }}
                >
                  {nameOf(id)}
                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        product_ids: current.product_ids.filter((value) => value !== id),
                      }))
                    }
                    aria-label="Remove"
                  >
                    <FiX />
                  </button>
                </span>
              ))}
            </div>
          </Field>

          {error && <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}
          <button type="submit" className="rounded-full px-6 py-2.5 text-sm font-bold text-white" style={{ backgroundColor: "var(--ph-accent)" }}>
            {editing ? "Save collection" : "Add collection"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
