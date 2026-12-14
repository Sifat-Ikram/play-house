"use client";

import { useCallback, useEffect, useState } from "react";
import { FiPlus, FiSave, FiTrash2 } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { confirmAction, toastSuccess } from "@/lib/swal";
import {
  PageHeader,
  Card,
  Field,
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

const FIELDS = [
  ["store_name", "Store name"],
  ["tagline", "Tagline"],
  ["logo_url", "Logo URL"],
  ["favicon_url", "Favicon URL"],
  ["currency", "Currency code"],
  ["support_email", "Support email"],
  ["support_phone", "Support phone"],
  ["address", "Store address"],
  ["facebook_url", "Facebook URL"],
  ["instagram_url", "Instagram URL"],
  ["whatsapp_url", "WhatsApp URL"],
  ["vat_rate", "VAT % (empty = use environment)"],
  ["gift_wrap_fee", "Gift wrap fee (BDT)"],
  ["low_stock_threshold", "Low stock alert level (default 5)"],
  ["min_order_amount", "Minimum order amount (BDT)"],
  ["max_item_quantity", "Maximum quantity of one item per order"],
  ["return_window_days", "Return window (days)"],
  ["loyalty_points_per_100", "Loyalty points per BDT 100 spent"],
  ["referral_reward_points", "Referral reward points"],
  ["abandoned_cart_hours", "Abandoned cart wait (hours)"],
];

const POLICY_FIELDS = [
  ["return_policy", "Return policy text"],
  ["shipping_policy", "Shipping policy text"],
  ["privacy_policy", "Privacy policy text"],
  ["terms_policy", "Terms and conditions text"],
];

const blankCoupon = {
  code: "",
  description: "",
  discount_type: "percent",
  discount_value: "",
  min_order: "",
  max_uses: "",
  starts_at: "",
  ends_at: "",
  is_active: true,
};

const dateValue = (v) => (v ? String(v).slice(0, 10) : "");

export default function AdminSettingsPage() {
  const api = useAdminApi();
  const [form, setForm] = useState(null);
  const [coupons, setCoupons] = useState([]);
  const [coupon, setCoupon] = useState(blankCoupon);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const [settings, list] = await Promise.all([
        api("/admin/settings"),
        api("/admin/coupons"),
      ]);
      setForm(settings.data || {});
      setCoupons(list.data || []);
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
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const saveSettings = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/admin/settings", { method: "PUT", body: form });
      toastSuccess("Store settings saved");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveCoupon = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/admin/coupons", { method: "POST", body: coupon });
      setCoupon(blankCoupon);
      setMessage("Coupon added");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeCoupon = async (c) => {
    if (
      !(await confirmAction({
        title: "Delete coupon?",
        text: `Delete "${c.code}"? This cannot be undone.`,
        confirmText: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await api(`/admin/coupons/${c.id}`, { method: "DELETE" });
      await load();
      toastSuccess("Coupon deleted");
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Store Settings"
        subtitle="Shop name, contact details, VAT and coupons"
      />

      {error && (
        <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}
      {message && (
        <p className="mb-3 text-sm font-semibold" style={{ color: "#1E9C79" }}>
          {message}
        </p>
      )}

      {loading || !form ? (
        <p className="text-sm text-[var(--ph-text-faint)]">Loading...</p>
      ) : (
        <>
          <Card>
            <form onSubmit={saveSettings} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {FIELDS.map(([key, label]) => (
                  <Field key={key} label={label}>
                    <input
                      value={form[key] ?? ""}
                      onChange={set(key)}
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.cod_enabled !== false}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, cod_enabled: e.target.checked }))
                  }
                  style={{ accentColor: "#F5A623" }}
                />
                Cash on delivery is open
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                {POLICY_FIELDS.map(([key, label]) => (
                  <Field key={key} label={label}>
                    <textarea
                      rows={5}
                      value={form[key] ?? ""}
                      onChange={set(key)}
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                ))}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-60"
                style={{ backgroundColor: "var(--ph-primary)" }}
              >
                <FiSave /> {busy ? "Saving..." : "Save settings"}
              </button>
            </form>
          </Card>

          <div className="mt-8">
            <h2
              className="mb-3 text-base font-semibold text-[var(--ph-text)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Coupons
            </h2>

            <Card>
              <form onSubmit={saveCoupon} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Code" required>
                    <input
                      value={coupon.code}
                      onChange={(e) =>
                        setCoupon((c) => ({
                          ...c,
                          code: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="EID25"
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Type">
                    <select
                      value={coupon.discount_type}
                      onChange={(e) =>
                        setCoupon((c) => ({
                          ...c,
                          discount_type: e.target.value,
                        }))
                      }
                      className={inputClass}
                      style={inputStyle}
                    >
                      <option value="percent">Percent</option>
                      <option value="fixed">Fixed amount</option>
                    </select>
                  </Field>
                  <Field label="Value" required>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={coupon.discount_value}
                      onChange={(e) =>
                        setCoupon((c) => ({
                          ...c,
                          discount_value: e.target.value,
                        }))
                      }
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Minimum order (BDT)">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={coupon.min_order}
                      onChange={(e) =>
                        setCoupon((c) => ({ ...c, min_order: e.target.value }))
                      }
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Max uses (empty = no limit)">
                    <input
                      type="number"
                      min="1"
                      value={coupon.max_uses}
                      onChange={(e) =>
                        setCoupon((c) => ({ ...c, max_uses: e.target.value }))
                      }
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Description">
                    <input
                      value={coupon.description}
                      onChange={(e) =>
                        setCoupon((c) => ({
                          ...c,
                          description: e.target.value,
                        }))
                      }
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Starts on">
                    <input
                      type="date"
                      value={coupon.starts_at}
                      onChange={(e) =>
                        setCoupon((c) => ({ ...c, starts_at: e.target.value }))
                      }
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Ends on">
                    <input
                      type="date"
                      value={coupon.ends_at}
                      onChange={(e) =>
                        setCoupon((c) => ({ ...c, ends_at: e.target.value }))
                      }
                      className={inputClass}
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Active">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={coupon.is_active}
                        onChange={(e) =>
                          setCoupon((c) => ({
                            ...c,
                            is_active: e.target.checked,
                          }))
                        }
                        style={{ accentColor: "#F5A623" }}
                      />
                      Usable at checkout
                    </label>
                  </Field>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                  style={{ backgroundColor: "var(--ph-accent)" }}
                >
                  <FiPlus /> {busy ? "Saving..." : "Add coupon"}
                </button>
              </form>
            </Card>

            <Card className="mt-4 overflow-x-auto !p-0">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr
                    className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Discount</th>
                    <th className="px-4 py-3">Min order</th>
                    <th className="px-4 py-3">Used</th>
                    <th className="px-4 py-3">Valid</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-[var(--ph-text-faint)]">
                        No coupons yet.
                      </td>
                    </tr>
                  )}
                  {coupons.map((c) => (
                    <tr
                      key={c.id}
                      className="border-b last:border-b-0"
                      style={{ borderColor: "var(--ph-border)" }}
                    >
                      <td className="px-4 py-3 font-bold text-[var(--ph-text)]">
                        {c.code}
                      </td>
                      <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                        {c.discount_type === "percent"
                          ? `${Number(c.discount_value)}%`
                          : `BDT ${Number(c.discount_value).toLocaleString()}`}
                      </td>
                      <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                        BDT {Number(c.min_order).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                        {c.used_count}
                        {c.max_uses ? ` / ${c.max_uses}` : ""}
                      </td>
                      <td className="px-4 py-3 text-[var(--ph-text-soft)]">
                        {dateValue(c.starts_at) || "now"} -{" "}
                        {dateValue(c.ends_at) || "no end"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => removeCoupon(c)}
                          aria-label="Delete coupon"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ph-coral)] hover:bg-[var(--ph-primary-soft)]"
                        >
                          <FiTrash2 />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
