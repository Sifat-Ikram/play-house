"use client";

import { useCallback, useEffect, useState } from "react";
import { FiPlus, FiEdit2, FiTrash2 } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { confirmAction, toastSuccess } from "@/lib/swal";
import {
  PageHeader,
  Card,
  Modal,
  Field,
  Dropdown,
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

const money = (v) => `BDT ${Number(v || 0).toLocaleString("en-BD")}`;
const today = () => new Date().toISOString().slice(0, 10);

const blank = {
  category_id: "",
  spent_at: today(),
  amount: "",
  description: "",
  payment_method: "",
};

export default function AdminExpensesPage() {
  const api = useAdminApi();
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ total: 0, by_category: [] });
  const [categories, setCategories] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  const [newCategory, setNewCategory] = useState("");

  const load = useCallback(async () => {
    try {
      const qs = [from && `from=${from}`, to && `to=${to}`].filter(Boolean).join("&");
      const [json, cats] = await Promise.all([
        api(`/admin/expenses${qs ? `?${qs}` : ""}`),
        api("/admin/expense-categories"),
      ]);
      setRows(json.data?.expenses || []);
      setSummary({
        total: json.data?.total || 0,
        by_category: json.data?.by_category || [],
      });
      setCategories(
        (cats.data || []).map((c) => ({ value: c.id, label: c.name })),
      );
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const openAdd = () => {
    setEditing(null);
    setForm(blank);
    setError("");
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      category_id: row.category_id || "",
      spent_at: String(row.spent_at).slice(0, 10),
      amount: String(row.amount),
      description: row.description,
      payment_method: row.payment_method || "",
    });
    setError("");
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/admin/expenses${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: form,
      });
      setOpen(false);
      await load();
      toastSuccess(editing ? "Expense updated" : "Expense added");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    if (
      !(await confirmAction({
        title: "Delete expense?",
        text: `Delete "${row.description}" (${money(row.amount)})?`,
        confirmText: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await api(`/admin/expenses/${row.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const addCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    try {
      await api("/admin/expense-categories", {
        method: "POST",
        body: { name: newCategory },
      });
      setNewCategory("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeCategory = async (id) => {
    try {
      await api(`/admin/expense-categories/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Expenses"
        subtitle="Money that leaves the shop, by category and date"
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-md"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            <FiPlus /> Add Expense
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <label className="text-xs font-bold text-[var(--ph-text-soft)]">
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className={`${inputClass} mt-1`}
            style={inputStyle}
          />
        </label>
        <label className="text-xs font-bold text-[var(--ph-text-soft)]">
          To
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className={`${inputClass} mt-1`}
            style={inputStyle}
          />
        </label>
        <p className="ml-auto rounded-xl px-4 py-2 text-sm font-bold" style={{ backgroundColor: "var(--ph-primary-soft)" }}>
          Total: {money(summary.total)}
        </p>
      </div>

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="overflow-x-auto !p-0 lg:col-span-2">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead>
              <tr className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]" style={{ borderColor: "var(--ph-border)" }}>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">Loading...</td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">No expenses in this range.</td>
                </tr>
              )}
              {rows.map((row) => (
                <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                  <td className="px-4 py-3">{String(row.spent_at).slice(0, 10)}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[var(--ph-text)]">{row.description}</p>
                    <p className="text-[11px] text-[var(--ph-text-faint)]">{row.payment_method || ""}</p>
                  </td>
                  <td className="px-4 py-3 text-[var(--ph-text-soft)]">{row.category_name || "—"}</td>
                  <td className="px-4 py-3 font-semibold">{money(row.amount)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => openEdit(row)} aria-label="Edit expense" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--ph-primary-soft)]">
                        <FiEdit2 />
                      </button>
                      <button type="button" onClick={() => remove(row)} aria-label="Delete expense" className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ph-coral)]">
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">By category</h2>
          {summary.by_category.length === 0 ? (
            <p className="text-sm text-[var(--ph-text-faint)]">Nothing yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {summary.by_category.map((c) => (
                <li key={c.category} className="flex justify-between border-b py-1" style={{ borderColor: "var(--ph-border)" }}>
                  <span className="text-[var(--ph-text)]">{c.category} ({c.count})</span>
                  <span className="font-semibold">{money(c.total)}</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mb-2 mt-5 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">Categories</h2>
          <ul className="space-y-1 text-sm">
            {categories.map((c) => (
              <li key={c.value} className="flex items-center justify-between gap-2 border-b py-1" style={{ borderColor: "var(--ph-border)" }}>
                <span className="text-[var(--ph-text)]">{c.label}</span>
                <button type="button" onClick={() => removeCategory(c.value)} aria-label="Delete category" className="text-[var(--ph-coral)]">
                  <FiTrash2 />
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={addCategory} className="mt-2 flex gap-2">
            <input
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="New category"
              className={inputClass}
              style={inputStyle}
            />
            <button type="submit" className="rounded-xl px-3 py-2 text-xs font-bold text-white" style={{ backgroundColor: "var(--ph-accent)" }}>
              Add
            </button>
          </form>
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit expense" : "Add expense"}>
        <form onSubmit={save} className="space-y-3">
          <Field label="Description" required>
            <input value={form.description} onChange={set("description")} className={inputClass} style={inputStyle} />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Amount (BDT)" required>
              <input type="number" min="0.01" step="0.01" value={form.amount} onChange={set("amount")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Date">
              <input type="date" value={form.spent_at} onChange={set("spent_at")} className={inputClass} style={inputStyle} />
            </Field>
          </div>
          <Field label="Category">
            <Dropdown
              options={categories}
              value={form.category_id}
              onChange={(v) => setForm((f) => ({ ...f, category_id: v }))}
              placeholder="Choose category"
            />
          </Field>
          <Field label="Paid with">
            <input value={form.payment_method} onChange={set("payment_method")} placeholder="Cash, bKash, bank" className={inputClass} style={inputStyle} />
          </Field>

          {error && <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="rounded-full px-5 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-50" style={{ backgroundColor: "var(--ph-primary)" }}>
              {busy ? "Saving..." : "Save expense"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full border px-5 py-2.5 text-sm font-bold" style={{ borderColor: "var(--ph-border)" }}>
              Cancel
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
