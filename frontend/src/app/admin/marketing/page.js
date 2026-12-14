"use client";

import { useCallback, useEffect, useState } from "react";
import { FiSend, FiCheck, FiX, FiGift } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { PageHeader, Card } from "@/components/admin/AdminUI";
import { toastSuccess } from "@/lib/swal";

const money = (value) => `BDT ${Number(value || 0).toLocaleString()}`;

export default function AdminMarketingPage() {
  const api = useAdminApi();
  const [providers, setProviders] = useState([]);
  const [carts, setCarts] = useState([]);
  const [registries, setRegistries] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [providerList, cartList, registryList] = await Promise.all([
        api("/admin/providers"),
        api("/admin/abandoned-carts"),
        api("/admin/registries"),
      ]);
      setProviders(providerList.data || []);
      setCarts(cartList.data || []);
      setRegistries(registryList.data || []);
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

  const runSweep = async () => {
    setBusy(true);
    try {
      const json = await api("/admin/abandoned-carts/run", { method: "POST" });
      toastSuccess(
        `Checked ${json.data.candidates} cart(s). Sent ${json.data.sent}, failed ${json.data.failed}.`,
      );
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Marketing and providers"
        subtitle="Cart recovery emails, gift registries and which keys are set"
      />

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--ph-text)]">
              Abandoned cart recovery
            </h2>
            <p className="text-xs text-[var(--ph-text-soft)]">
              Sends one reminder per customer per week. The wait time is set in
              Store Settings.
            </p>
          </div>
          <button
            type="button"
            onClick={runSweep}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            <FiSend /> {busy ? "Running..." : "Run now"}
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]" style={{ borderColor: "var(--ph-border)" }}>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Cart</th>
                <th className="py-2">Sent</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-[var(--ph-text-faint)]">Loading...</td>
                </tr>
              )}
              {!loading && carts.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-[var(--ph-text-faint)]">No reminders sent yet.</td>
                </tr>
              )}
              {carts.map((row) => (
                <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: "var(--ph-border)" }}>
                  <td className="py-2 pr-3">{row.customer_name || `#${row.user_id}`}</td>
                  <td className="py-2 pr-3 text-[var(--ph-text-soft)]">{row.email}</td>
                  <td className="py-2 pr-3">{row.item_count} item · {money(row.cart_value)}</td>
                  <td className="py-2 text-[11px] text-[var(--ph-text-faint)]">
                    {new Date(row.sent_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mb-6">
        <h2 className="mb-3 text-base font-semibold text-[var(--ph-text)]">Provider keys</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {providers.map((provider) => (
            <li
              key={provider.key}
              className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm"
              style={{ borderColor: "var(--ph-border)" }}
            >
              <span>
                <span className="block font-semibold text-[var(--ph-text)]">{provider.name}</span>
                <span className="text-[11px] text-[var(--ph-text-faint)]">{provider.key}</span>
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
                style={{
                  backgroundColor: provider.ready ? "#DFF5EA" : "#FFF3D6",
                  color: provider.ready ? "#1E9C79" : "#B97A0A",
                }}
              >
                {provider.ready ? <FiCheck /> : <FiX />}
                {provider.ready ? "set" : "not set"}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-[var(--ph-text)]">
          <FiGift /> Gift registries
        </h2>
        {registries.length === 0 ? (
          <p className="text-sm text-[var(--ph-text-faint)]">No gift registries yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {registries.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-b-0"
                style={{ borderColor: "var(--ph-border)" }}
              >
                <span>
                  <span className="font-semibold text-[var(--ph-text)]">{row.title}</span>
                  <span className="ml-2 text-[11px] text-[var(--ph-text-faint)]">
                    {row.owner_name} · {row.owner_email}
                  </span>
                </span>
                <span className="text-[11px] font-bold uppercase text-[var(--ph-text-soft)]">
                  {row.item_count} gifts · {row.is_public ? "public" : "private"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
