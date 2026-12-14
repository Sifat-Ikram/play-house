"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiGift, FiPlus, FiTrash2, FiCopy } from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";
import { confirmAction, toastSuccess, toastError } from "@/lib/swal";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const inputStyle = {
  borderColor: "var(--ph-border)",
  backgroundColor: "var(--ph-bg)",
  color: "var(--ph-text)",
  fontFamily: "var(--font-body)",
};

const blank = {
  title: "",
  child_name: "",
  event_date: "",
  message: "",
  is_public: true,
};

const RegistryContent = () => {
  const { authFetch, isLoggedIn, authLoading } = useAuth();
  const router = useRouter();
  const [registries, setRegistries] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await authFetch(`${baseUrl}/shop/registries/mine`);
      const json = await res.json();
      setRegistries(json.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn) {
      setLoading(false);
      return;
    }
    load();
  }, [authLoading, isLoggedIn, load]);

  useEffect(() => {
    if (authLoading || !isLoggedIn) return;
    fetch(`${baseUrl}/product-listing`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.data) {
          setProducts(
            json.data.map((row) => ({ id: row.product_id, name: row.product_name })),
          );
        }
      })
      .catch(() => {});
  }, [authLoading, isLoggedIn]);

  const create = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await authFetch(`${baseUrl}/shop/registries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not create registry");
      setForm(blank);
      await load();
      toastSuccess("Gift registry created");
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (registry) => {
    if (
      !(await confirmAction({
        title: "Delete registry?",
        text: `Delete "${registry.title}" and its gift list?`,
        confirmText: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await authFetch(`${baseUrl}/shop/registries/${registry.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const addItem = async (registry, productId) => {
    if (!productId) return;
    try {
      await authFetch(`${baseUrl}/shop/registries/${registry.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: Number(productId), quantity_wanted: 1 }),
      });
      await load();
      toastSuccess("Gift added");
    } catch (err) {
      setError(err.message);
    }
  };

  const removeItem = async (registry, itemId) => {
    try {
      await authFetch(`${baseUrl}/shop/registries/${registry.id}/items/${itemId}`, {
        method: "DELETE",
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const copyLink = async (slug) => {
    const link = `${window.location.origin}/registry/${slug}`;
    try {
      await navigator.clipboard.writeText(link);
      toastSuccess("Share link copied");
    } catch {
      toastError(link);
    }
  };

  if (authLoading) return null;

  if (!isLoggedIn) {
    return (
      <div className="ph-shell py-16 text-center">
        <p className="mb-4 text-lg font-semibold text-[var(--ph-text)]">
          Log in to make a gift registry.
        </p>
        <button
          type="button"
          onClick={() => router.push("/logIn")}
          className="rounded-full px-6 py-3 text-sm font-bold text-white"
          style={{ backgroundColor: "var(--ph-accent)" }}
        >
          Go to login
        </button>
      </div>
    );
  }

  return (
    <div className="ph-shell py-6 sm:py-10">
      <section
        className="mb-6 rounded-[24px] px-5 py-7 sm:rounded-[28px] sm:px-8 sm:py-9"
        style={{ backgroundColor: "#B9E6E3" }}
      >
        <p
          className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
          style={{ color: "var(--ph-accent-dark)", fontFamily: "var(--font-body)" }}
        >
          Gift registry
        </p>
        <h1
          className="text-2xl font-semibold text-[#1E2B2B] sm:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          A wish list your friends can share
        </h1>
      </section>

      {error && <p className="mb-4 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <form
        onSubmit={create}
        className="mb-8 grid gap-3 rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 sm:grid-cols-2 sm:p-5"
      >
        <input
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          placeholder="Registry name (e.g. Ayaan's birthday)"
          className="rounded-xl border px-3 py-2.5 text-sm"
          style={inputStyle}
        />
        <input
          value={form.child_name}
          onChange={(e) => setForm((f) => ({ ...f, child_name: e.target.value }))}
          placeholder="Child's name"
          className="rounded-xl border px-3 py-2.5 text-sm"
          style={inputStyle}
        />
        <input
          type="date"
          value={form.event_date}
          onChange={(e) => setForm((f) => ({ ...f, event_date: e.target.value }))}
          className="rounded-xl border px-3 py-2.5 text-sm"
          style={inputStyle}
        />
        <input
          value={form.message}
          onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
          placeholder="A short message for friends"
          className="rounded-xl border px-3 py-2.5 text-sm"
          style={inputStyle}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.is_public}
            onChange={(e) => setForm((f) => ({ ...f, is_public: e.target.checked }))}
            style={{ accentColor: "#F5A623" }}
          />
          Anyone with the link can see it
        </label>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white"
          style={{ backgroundColor: "var(--ph-accent)" }}
        >
          <FiPlus /> Create registry
        </button>
      </form>

      {loading && <p className="text-sm text-[var(--ph-text-faint)]">Loading...</p>}

      <div className="space-y-4">
        {registries.map((registry) => (
          <div
            key={registry.id}
            className="rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2
                  className="text-lg font-semibold text-[var(--ph-text)]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {registry.title}
                </h2>
                <p className="text-xs text-[var(--ph-text-soft)]">
                  {registry.child_name ? `${registry.child_name} · ` : ""}
                  {registry.event_date
                    ? new Date(registry.event_date).toLocaleDateString()
                    : "No date"}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => copyLink(registry.slug)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--ph-border)] px-3 py-2 text-xs font-bold"
                >
                  <FiCopy /> Share link
                </button>
                <Link
                  href={`/registry/${registry.slug}`}
                  className="rounded-full border border-[var(--ph-border)] px-3 py-2 text-xs font-bold"
                >
                  View
                </Link>
                <button
                  type="button"
                  onClick={() => remove(registry)}
                  aria-label="Delete registry"
                  className="rounded-full border border-[var(--ph-border)] px-3 py-2 text-xs text-[var(--ph-coral)]"
                >
                  <FiTrash2 />
                </button>
              </div>
            </div>

            <ul className="mt-3 space-y-1.5">
              {registry.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 border-b py-1.5 text-sm last:border-b-0"
                  style={{ borderColor: "var(--ph-border)" }}
                >
                  <span className="min-w-0 truncate text-[var(--ph-text)]">
                    {item.product_name}
                    <span className="ml-2 text-[11px] text-[var(--ph-text-faint)]">
                      {item.quantity_purchased}/{item.quantity_wanted} bought
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(registry, item.id)}
                    aria-label="Remove gift"
                    className="text-[var(--ph-coral)]"
                  >
                    <FiTrash2 />
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <FiGift className="text-[var(--ph-accent)]" />
              <select
                onChange={(e) => {
                  addItem(registry, e.target.value);
                  e.target.value = "";
                }}
                defaultValue=""
                className="rounded-xl border px-3 py-2 text-sm"
                style={inputStyle}
              >
                <option value="">Add a toy...</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RegistryContent;
