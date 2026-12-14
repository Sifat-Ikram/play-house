"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { FiSave } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { toastSuccess } from "@/lib/swal";
import { PageHeader, Card } from "@/components/admin/AdminUI";

const PERMISSIONS = [
  ["read", "See admin pages"],
  ["catalog:write", "Change products and brands"],
  ["inventory:write", "Change stock and prices"],
  ["orders:write", "Change order status"],
  ["carts:write", "Change carts"],
  ["reviews:write", "Handle reviews"],
  ["payments:write", "Handle payments"],
  ["settings:write", "Change store settings"],
  ["customers:read", "See customer details"],
  ["reports:read", "See reports"],
  ["templates:write", "Edit email templates"],
  ["suppliers:write", "Manage suppliers"],
  ["purchase:write", "Manage purchase orders"],
  ["expenses:write", "Manage expenses"],
  ["crm:write", "Customer notes and segments"],
  ["audit:read", "See the admin activity log"],
  ["finance:read", "See financial reports"],
];

export default function AdminUserProfilePage() {
  const { id } = useParams();
  const api = useAdminApi();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState(null);

  const load = useCallback(async () => {
    try {
      const json = await api(`/admin/users/${id}/profile`);
      setProfile(json.data);
      setCustom(json.data?.user?.permissions || null);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = (perm) => (e) => {
    setCustom((current) => {
      const list = current || [];
      return e.target.checked
        ? [...list, perm]
        : list.filter((p) => p !== perm);
    });
  };

  const clearCustom = () => setCustom(null);

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await api(`/admin/users/${id}/permissions`, {
        method: "PATCH",
        body: { permissions: custom },
      });
      toastSuccess("Permissions saved");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Customer Profile" />
        <p className="text-sm text-[var(--ph-text-faint)]">Loading...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div>
        <PageHeader title="Customer Profile" />
        <p className="text-sm font-semibold text-[var(--ph-coral)]">
          {error || "Customer not found"}
        </p>
      </div>
    );
  }

  const { user, stats, orders, tickets, reviews } = profile;

  return (
    <div>
      <PageHeader
        title={user.name}
        subtitle={`${user.email} · ${user.role}`}
      />
      {error && (
        <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
            Details
          </h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--ph-text-soft)]">Phone</dt>
              <dd className="font-semibold text-[var(--ph-text)]">
                {user.phone_number || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--ph-text-soft)]">Joined</dt>
              <dd className="font-semibold text-[var(--ph-text)]">
                {new Date(user.created_at).toLocaleDateString("en-GB")}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--ph-text-soft)]">Role</dt>
              <dd className="font-semibold capitalize text-[var(--ph-text)]">
                {user.role}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--ph-text-soft)]">Orders</dt>
              <dd className="font-semibold text-[var(--ph-text)]">{stats.orders}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--ph-text-soft)]">Total spent</dt>
              <dd className="font-semibold text-[var(--ph-text)]">
                BDT {Number(stats.total_spent).toLocaleString()}
              </dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
            Recent orders
          </h2>
          {orders.length === 0 ? (
            <p className="text-sm text-[var(--ph-text-faint)]">No orders yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {orders.slice(0, 10).map((o) => (
                <li
                  key={o.id}
                  className="flex items-center justify-between gap-3 border-b pb-2 last:border-0"
                  style={{ borderColor: "var(--ph-border)" }}
                >
                  <span className="font-semibold text-[var(--ph-text)]">
                    #{o.id} · {o.status}
                  </span>
                  <span className="text-[var(--ph-text-soft)]">
                    BDT {Number(o.total).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mb-2 mt-5 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
            Support tickets
          </h2>
          {tickets.length === 0 ? (
            <p className="text-sm text-[var(--ph-text-faint)]">No tickets.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {tickets.slice(0, 5).map((t) => (
                <li key={t.id} className="text-[var(--ph-text)]">
                  {t.subject} · <span className="capitalize">{t.status}</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mb-2 mt-5 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
            Reviews
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-[var(--ph-text-faint)]">No reviews.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {reviews.slice(0, 5).map((r) => (
                <li key={r.id} className="text-[var(--ph-text)]">
                  {r.rating}★ · {String(r.comment || "").slice(0, 80)}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
          Staff permissions
        </h2>
        <p className="mb-3 text-xs text-[var(--ph-text-soft)]">
          Tick only what this person may do. No ticks means the normal role
          access. Admins always have full access.
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {PERMISSIONS.map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <input
                type="checkbox"
                checked={(custom || []).includes(key)}
                onChange={toggle(key)}
                style={{ accentColor: "#F5A623" }}
              />
              <span>
                <span className="block font-semibold text-[var(--ph-text)]">
                  {label}
                </span>
                <span className="block text-[11px] text-[var(--ph-text-faint)]">
                  {key}
                </span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={save}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            <FiSave /> {busy ? "Saving..." : "Save permissions"}
          </button>
          <button
            type="button"
            onClick={clearCustom}
            className="rounded-full border px-5 py-2.5 text-sm font-bold text-[var(--ph-text)] disabled:opacity-60"
            style={{ borderColor: "var(--ph-border)" }}
          >
            Use normal role access
          </button>
        </div>
        {custom === null && (
          <p className="mt-2 text-[11px] text-[var(--ph-text-faint)]">
            This user uses the normal role access now.
          </p>
        )}
      </Card>
    </div>
  );
}
