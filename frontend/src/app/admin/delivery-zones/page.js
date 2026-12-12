"use client";

import { confirmAction, toastSuccess } from "@/lib/swal";

import { useCallback, useEffect, useState } from "react";
import { FiPlus, FiEdit2, FiTrash2, FiStar } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import {
  PageHeader,
  Card,
  Modal,
  Field,
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

const blank = {
  code: "",
  label_en: "",
  label_bn: "",
  cities: "",
  cost: "",
  eta_days: "",
  is_default: false,
  is_active: true,
};

const toForm = (z) => ({
  code: z.code,
  label_en: z.label_en || "",
  label_bn: z.label_bn || "",
  cities: (z.cities || []).join(", "),
  cost: String(z.cost ?? ""),
  eta_days: z.eta_days || "",
  is_default: !!z.is_default,
  is_active: !!z.is_active,
});

const toPayload = (form) => ({
  code: form.code.trim().toUpperCase(),
  label_en: form.label_en.trim(),
  label_bn: form.label_bn.trim(),
  cities: form.cities
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean),
  cost: Number(form.cost || 0),
  eta_days: form.eta_days.trim(),
  is_default: !!form.is_default,
  is_active: !!form.is_active,
});

export default function AdminDeliveryZonesPage() {
  const api = useAdminApi();
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const json = await api("/admin/delivery-zones");
      setZones(json.data || []);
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

  const openAdd = () => {
    setEditing(null);
    setForm(blank);
    setError("");
    setMessage("");
    setOpen(true);
  };

  const openEdit = (zone) => {
    setEditing(zone);
    setForm(toForm(zone));
    setError("");
    setMessage("");
    setOpen(true);
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!form.label_en.trim() || !form.code.trim()) {
      return setError("Code and English label are required");
    }
    setBusy(true);
    try {
      await api(
        `/admin/delivery-zones${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          body: toPayload(form),
        },
      );
      setOpen(false);
      await load();
      toastSuccess(editing ? "Zone updated" : "Zone added");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setDefault = async (zone) => {
    setError("");
    setMessage("");
    try {
      await api(`/admin/delivery-zones/${zone.id}/default`, {
        method: "PATCH",
      });
      await load();
      toastSuccess(`${zone.label_en} is now the default zone`);
    } catch (e) {
      setError(e.message);
    }
  };

  const toggleActive = async (zone) => {
    setError("");
    setMessage("");
    try {
      await api(`/admin/delivery-zones/${zone.id}`, {
        method: "PUT",
        body: toPayload({ ...toForm(zone), is_active: !zone.is_active }),
      });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (zone) => {
    if (
      !(await confirmAction({
        title: "Delete delivery zone?",
        text: `Delete the "${zone.label_en}" zone? This cannot be undone.`,
        confirmText: "Delete",
        danger: true,
      }))
    )
      return;
    setError("");
    setMessage("");
    try {
      await api(`/admin/delivery-zones/${zone.id}`, { method: "DELETE" });
      await load();
      toastSuccess("Zone deleted");
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Delivery Zones"
        subtitle="Shipping prices and cities used at checkout"
        action={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-md"
            style={{ backgroundColor: "var(--ph-accent)", fontFamily: "var(--font-body)" }}
          >
            <FiPlus /> Add Zone
          </button>
        }
      />

      <p className="mb-4 text-xs text-[var(--ph-text-soft)]" style={{ fontFamily: "var(--font-body)" }}>
        The default zone is the fallback for a city that is not in any list. At
        least one active zone must always exist.
      </p>

      {error && (
        <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}
      {message && (
        <p className="mb-3 text-sm font-semibold" style={{ color: "#1E9C79" }}>
          {message}
        </p>
      )}

      <Card className="overflow-x-auto !p-0">
        <table
          className="w-full min-w-[860px] text-left text-sm"
          style={{ fontFamily: "var(--font-body)" }}
        >
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <th className="px-4 py-3">Zone</th>
              <th className="px-4 py-3">Cities</th>
              <th className="px-4 py-3">Cost</th>
              <th className="px-4 py-3">ETA</th>
              <th className="px-4 py-3">Default</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3">Actions</th>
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
            {!loading && zones.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">
                  No delivery zones yet.
                </td>
              </tr>
            )}
            {zones.map((z) => (
              <tr
                key={z.id}
                className="border-b last:border-b-0"
                style={{ borderColor: "var(--ph-border)" }}
              >
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--ph-text)]">{z.label_en}</p>
                  <p className="text-[11px] text-[var(--ph-text-faint)]">
                    {z.code}
                    {z.label_bn ? ` · ${z.label_bn}` : ""}
                  </p>
                </td>
                <td className="max-w-[240px] px-4 py-3 text-[var(--ph-text-soft)]">
                  {(z.cities || []).length ? z.cities.join(", ") : "Fallback for other cities"}
                </td>
                <td className="px-4 py-3 font-semibold text-[var(--ph-text)]">
                  BDT {Number(z.cost).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                  {z.eta_days || "—"}
                </td>
                <td className="px-4 py-3">
                  {z.is_default ? (
                    <span
                      className="rounded-full px-2.5 py-1 text-[10px] font-bold"
                      style={{ backgroundColor: "var(--ph-primary)", color: "#1E2B2B" }}
                    >
                      Default
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDefault(z)}
                      className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-bold text-[var(--ph-text)]"
                      style={{ borderColor: "var(--ph-border)" }}
                    >
                      <FiStar /> Make default
                    </button>
                  )}
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleActive(z)}
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: z.is_active ? "#DFF5EA" : "#FFE7E3",
                      color: z.is_active ? "#1E9C79" : "var(--ph-coral)",
                    }}
                  >
                    {z.is_active ? "Active" : "Inactive"}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(z)}
                      aria-label="Edit zone"
                      className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--ph-primary-soft)]"
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(z)}
                      aria-label="Delete zone"
                      disabled={z.is_default}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ph-coral)] hover:bg-[var(--ph-primary-soft)] disabled:opacity-30"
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
        title={editing ? `Edit ${editing.label_en}` : "Add delivery zone"}
      >
        <form onSubmit={save} className="space-y-4">
          <Field label="Code" required hint="Not editable after creation. Orders store this code.">
            <input
              value={form.code}
              onChange={set("code")}
              disabled={!!editing}
              placeholder="INSIDE_DHAKA"
              className={inputClass}
              style={{ ...inputStyle, textTransform: "uppercase" }}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Label (English)" required>
              <input value={form.label_en} onChange={set("label_en")} className={inputClass} style={inputStyle} />
            </Field>
            <Field label="Label (Bangla)">
              <input value={form.label_bn} onChange={set("label_bn")} className={inputClass} style={inputStyle} />
            </Field>
          </div>
          <Field label="Cities" hint="Comma separated. Leave empty for the fallback zone.">
            <input
              value={form.cities}
              onChange={set("cities")}
              placeholder="Dhaka, Gazipur"
              className={inputClass}
              style={inputStyle}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Shipping cost (BDT)" required>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.cost}
                onChange={set("cost")}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <Field label="ETA text">
              <input
                value={form.eta_days}
                onChange={set("eta_days")}
                placeholder="1-2 days"
                className={inputClass}
                style={inputStyle}
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-5">
            <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ fontFamily: "var(--font-body)" }}>
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => setForm((f) => ({ ...f, is_default: e.target.checked }))}
                style={{ accentColor: "#F5A623" }}
              />
              Default zone
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ fontFamily: "var(--font-body)" }}>
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                style={{ accentColor: "#F5A623" }}
              />
              Active at checkout
            </label>
          </div>

          {error && (
            <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
          )}

          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full px-6 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-50"
              style={{ backgroundColor: "var(--ph-primary)", fontFamily: "var(--font-body)" }}
            >
              {busy ? "Saving..." : "Save zone"}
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
    </div>
  );
}
