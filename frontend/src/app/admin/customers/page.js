"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiEye, FiPlus, FiTrash2, FiSave } from "react-icons/fi";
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

const money = (v) => `BDT ${Number(v || 0).toLocaleString("en-BD")}`;

const SEGMENTS = [
  ["", "All customers"],
  ["repeat", "Repeat buyers"],
  ["vip", "High spend"],
  ["inactive", "Inactive 60 days"],
  ["new", "One order"],
  ["opted_out", "Marketing off"],
];

export default function AdminCustomersPage() {
  const api = useAdminApi();
  const [rows, setRows] = useState([]);
  const [segment, setSegment] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [detail, setDetail] = useState(null);
  const [note, setNote] = useState("");
  const [tags, setTags] = useState("");
  const [optIn, setOptIn] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const qs = [q && `q=${encodeURIComponent(q)}`, segment && `segment=${segment}`]
        .filter(Boolean)
        .join("&");
      const json = await api(`/admin/customers${qs ? `?${qs}` : ""}`);
      setRows(json.data || []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, q, segment]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id) => {
    setNote("");
    try {
      const json = await api(`/admin/customers/${id}`);
      setDetail(json.data);
      setTags((json.data.customer_tags || []).join(", "));
      setOptIn(json.data.marketing_opt_in !== false);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };

  const addNote = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    try {
      await api(`/admin/customers/${detail.id}/notes`, {
        method: "POST",
        body: { note },
      });
      setNote("");
      await openDetail(detail.id);
      toastSuccess("Note saved");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeNote = async (id) => {
    if (!detail) return;
    try {
      await api(`/admin/customer-notes/${id}`, { method: "DELETE" });
      await openDetail(detail.id);
    } catch (e) {
      setError(e.message);
    }
  };

  const savePrefs = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      await api(`/admin/customers/${detail.id}/preferences`, {
        method: "PUT",
        body: {
          marketing_opt_in: optIn,
          customer_tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        },
      });
      await openDetail(detail.id);
      await load();
      toastSuccess("Customer preferences saved");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Who buys, how often, and what they told you"
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {SEGMENTS.map(([key, label]) => (
          <button
            key={key || "all"}
            type="button"
            onClick={() => setSegment(key)}
            className="rounded-full border px-3.5 py-1.5 text-xs font-bold"
            style={{
              borderColor: "var(--ph-border)",
              backgroundColor: segment === key ? "var(--ph-primary)" : "transparent",
            }}
          >
            {label}
          </button>
        ))}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email or phone"
          className={`${inputClass} max-w-xs`}
          style={inputStyle}
        />
      </div>

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]" style={{ borderColor: "var(--ph-border)" }}>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Spent</th>
              <th className="px-4 py-3">Average</th>
              <th className="px-4 py-3">Last order</th>
              <th className="px-4 py-3">Marketing</th>
              <th className="px-4 py-3">Open</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">Loading...</td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[var(--ph-text-faint)]">No customers in this view.</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[var(--ph-text)]">{row.name}</p>
                  <p className="text-[11px] text-[var(--ph-text-faint)]">{row.email}</p>
                  {(row.customer_tags || []).length > 0 && (
                    <p className="text-[11px] text-[var(--ph-text-soft)]">
                      {(row.customer_tags || []).join(" · ")}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">{row.orders}</td>
                <td className="px-4 py-3">{money(row.total_spent)}</td>
                <td className="px-4 py-3">{money(row.avg_order)}</td>
                <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                  {row.last_order_at ? String(row.last_order_at).slice(0, 10) : "—"}
                </td>
                <td className="px-4 py-3 text-[11px] font-bold">
                  {row.marketing_opt_in ? "On" : "Off"}
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => openDetail(row.id)}
                    aria-label="Open customer"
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
                <p className="text-[var(--ph-text)]">{detail.email}</p>
                <p className="text-[var(--ph-text-soft)]">{detail.phone_number || "No phone"}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-[var(--ph-text-faint)]">Shopping</p>
                <p className="text-[var(--ph-text)]">
                  {detail.orders} orders · {money(detail.total_spent)}
                </p>
                <p className="text-[var(--ph-text-soft)]">
                  Joined {String(detail.joined).slice(0, 10)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Field label="Tags" hint="Comma separated. Example: wholesale, birthday shopper.">
                <input value={tags} onChange={(e) => setTags(e.target.value)} className={inputClass} style={inputStyle} />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} style={{ accentColor: "#F5A623" }} />
                Customer agrees to marketing email
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={savePrefs}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold text-[#1E2B2B] disabled:opacity-50"
                  style={{ backgroundColor: "var(--ph-primary)" }}
                >
                  <FiSave /> Save preferences
                </button>
                <Link
                  href={`/admin/users/${detail.id}`}
                  className="rounded-full border px-5 py-2 text-sm font-bold"
                  style={{ borderColor: "var(--ph-border)" }}
                >
                  Full profile
                </Link>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">Notes</h3>
              <form onSubmit={addNote} className="mb-2 flex gap-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Called about a late parcel"
                  className={inputClass}
                  style={inputStyle}
                />
                <button type="submit" disabled={busy || !note.trim()} className="rounded-xl px-3 py-2 text-xs font-bold text-white disabled:opacity-50" style={{ backgroundColor: "var(--ph-accent)" }}>
                  <FiPlus />
                </button>
              </form>
              {detail.notes.length === 0 ? (
                <p className="text-sm text-[var(--ph-text-faint)]">No notes yet.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {detail.notes.map((n) => (
                    <li key={n.id} className="flex items-start justify-between gap-2 border-b py-1.5" style={{ borderColor: "var(--ph-border)" }}>
                      <span>
                        <span className="block text-[var(--ph-text)]">{n.note}</span>
                        <span className="text-[11px] text-[var(--ph-text-faint)]">
                          {n.admin_name || "Admin"} · {String(n.created_at).slice(0, 10)}
                        </span>
                      </span>
                      <button type="button" onClick={() => removeNote(n.id)} aria-label="Delete note" className="text-[var(--ph-coral)]">
                        <FiTrash2 />
                      </button>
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
