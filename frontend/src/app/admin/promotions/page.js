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
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

const blank = {
  name: "",
  description: "",
  discount_type: "percent",
  discount_value: "",
  min_order: "",
  max_discount: "",
  audience: "all",
  starts_at: "",
  ends_at: "",
  is_active: true,
};

const dateValue = (value) => (value ? String(value).slice(0, 10) : "");
const money = (value) => `BDT ${Number(value || 0).toLocaleString()}`;

export default function AdminPromotionsPage() {
  const api = useAdminApi();
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const json = await api("/admin/promotions");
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

  const set = (key) => (e) =>
    setForm((current) => ({ ...current, [key]: e.target.value }));

  const openAdd = () => {
    setEditing(null);
    setForm(blank);
    setError("");
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name || "",
      description: row.description || "",
      discount_type: row.discount_type || "percent",
      discount_value: row.discount_value ?? "",
      min_order: row.min_order ?? "",
      max_discount: row.max_discount ?? "",
      audience: row.audience || "all",
      starts_at: dateValue(row.starts_at),
      ends_at: dateValue(row.ends_at),
      is_active: row.is_active !== false,
    });
    setError("");
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api(`/admin/promotions${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: form,
      });
      setOpen(false);
      await load();
      toastSuccess(editing ? "Promotion updated" : "Promotion added");
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (row) => {
    if (
      !(await confirmAction({
        title: "Delete promotion?",
        text: `Delete "${row.name}"?`,
        confirmText: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await api(`/admin/promotions/${row.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Promotions"
        subtitle="Automatic campaigns that apply on top of coupons"
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            <FiPlus /> Add promotion
          </button>
        }
      />

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Minimum</th>
              <th className="px-4 py-3">Audience</th>
              <th className="px-4 py-3">Dates</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[var(--ph-text-faint)]">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[var(--ph-text-faint)]">
                  No promotions yet.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--ph-text)]">{row.name}</p>
                  <p className="text-[11px] text-[var(--ph-text-faint)]">{row.description}</p>
                </td>
                <td className="px-4 py-3">
                  {row.discount_type === "percent"
                    ? `${Number(row.discount_value)}%`
                    : money(row.discount_value)}
                </td>
                <td className="px-4 py-3">{money(row.min_order)}</td>
                <td className="px-4 py-3 capitalize">{row.audience}</td>
                <td className="px-4 py-3 text-[11px]">
                  {dateValue(row.starts_at) || "now"} - {dateValue(row.ends_at) || "no end"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: row.is_active ? "#DFF5EA" : "#FFE7E3",
                      color: row.is_active ? "#1E9C79" : "var(--ph-coral)",
                    }}
                  >
                    {row.is_active ? "on" : "off"}
                  </span>
                </td>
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

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit promotion" : "Add promotion"} wide>
        <form onSubmit={save} className="space-y-4">
          <Field label="Name" required>
            <input value={form.name} onChange={set("name")} className={inputClass} style={inputStyle} />
          </Field>
          <Field label="Description">
            <input value={form.description} onChange={set("description")} className={inputClass} style={inputStyle} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Type">
              <select value={form.discount_type} onChange={set("discount_type")} className={inputClass} style={inputStyle}>
                <option value="percent">Percent</option>
                <option value="fixed">Fixed amount</option>
              </select>
            </Field>
            <Field label="Value" required>
              <input type="number" min="0.01" step="0.01" value={form.discount_value} onChange={set("discount_value")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Minimum order">
              <input type="number" min="0" step="0.01" value={form.min_order} onChange={set("min_order")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Max discount">
              <input type="number" min="0" step="0.01" value={form.max_discount} onChange={set("max_discount")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Audience">
              <select value={form.audience} onChange={set("audience")} className={inputClass} style={inputStyle}>
                <option value="all">Everyone</option>
                <option value="new">First order</option>
                <option value="returning">Returning customers</option>
              </select>
            </Field>
            <Field label="Active">
              <label className="flex items-center gap-2 pt-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((current) => ({ ...current, is_active: e.target.checked }))}
                  style={{ accentColor: "#F5A623" }}
                />
                Runs at checkout
              </label>
            </Field>
            <Field label="Starts on">
              <input type="date" value={form.starts_at} onChange={set("starts_at")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Ends on">
              <input type="date" value={form.ends_at} onChange={set("ends_at")} className={inputClass} style={inputStyle} />
            </Field>
          </div>
          {error && <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}
          <button type="submit" className="rounded-full px-6 py-2.5 text-sm font-bold text-white" style={{ backgroundColor: "var(--ph-accent)" }}>
            {editing ? "Save promotion" : "Add promotion"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
