"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FiPackage, FiShoppingCart } from "react-icons/fi";
import { useCart } from "@/provider/CartProvider";
import { toastError, toastSuccess } from "@/lib/swal";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const FALLBACK_IMAGE = "https://i.ibb.co.com/dsNfjCKm/download-14.jpg";

const BundlesContent = () => {
  const { addToCart } = useCart();
  const [bundles, setBundles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${baseUrl}/shop/bundles`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || "Could not load bundles");
        const list = json.data || [];
        const details = await Promise.all(
          list.map(async (bundle) => {
            try {
              const detail = await fetch(`${baseUrl}/shop/bundles/${bundle.slug}`);
              const body = await detail.json();
              return body.data || null;
            } catch {
              return null;
            }
          }),
        );
        setBundles(details.filter(Boolean));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const addBundle = async (bundle) => {
    setBusy(bundle.id);
    let added = 0;
    for (const item of bundle.items) {
      if (!item.inventory_id) continue;
      const ok = await addToCart(item.inventory_id, Number(item.quantity) || 1);
      if (ok) added += 1;
    }
    setBusy(null);
    if (added === bundle.items.length) {
      toastSuccess(`${bundle.title} added to cart`);
    } else if (added > 0) {
      toastSuccess("Some items were added. Check stock in the cart.");
    } else {
      toastError("These toys are out of stock right now");
    }
  };

  return (
    <div className="ph-shell py-6 sm:py-10">
      <section
        className="mb-6 rounded-[24px] px-5 py-7 sm:mb-8 sm:rounded-[28px] sm:px-8 sm:py-9"
        style={{ backgroundColor: "#FCD98C" }}
      >
        <p
          className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] sm:text-xs"
          style={{ color: "var(--ph-primary-dark)", fontFamily: "var(--font-body)" }}
        >
          Bundles
        </p>
        <h1
          className="text-2xl font-semibold text-[#1E2B2B] sm:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Toy bundle builder
        </h1>
        <p className="mt-1 text-sm text-[#1E2B2B]/70">
          Ready-made sets at a lower price. Add the whole set in one tap, or use it
          as a starting point.
        </p>
      </section>

      {error && <p className="mb-4 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}
      {loading && <p className="text-sm text-[var(--ph-text-faint)]">Loading bundles...</p>}
      {!loading && bundles.length === 0 && (
        <p className="rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-6 text-center text-sm text-[var(--ph-text-faint)]">
          No bundles yet. Please check back soon.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {bundles.map((bundle) => (
          <div
            key={bundle.id}
            className="rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 shadow-sm sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  className="text-lg font-semibold text-[var(--ph-text)]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {bundle.title}
                </h2>
                <p className="text-xs text-[var(--ph-text-soft)]">{bundle.description}</p>
              </div>
              {Number(bundle.discount_percent) > 0 && (
                <span
                  className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold"
                  style={{ backgroundColor: "var(--ph-primary-soft)", color: "var(--ph-primary-dark)" }}
                >
                  Save {Number(bundle.discount_percent)}%
                </span>
              )}
            </div>

            <ul className="mt-3 space-y-2">
              {bundle.items.map((item) => (
                <li key={item.product_id} className="flex items-center gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--ph-border)]">
                    <Image
                      src={item.display_image_url || FALLBACK_IMAGE}
                      alt={item.product_name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-semibold text-[var(--ph-text)]">
                      {item.product_name}
                    </p>
                    <p className="text-[11px] text-[var(--ph-text-faint)]">
                      Qty {item.quantity} · BDT {Number(item.selling_price).toLocaleString()}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ph-border)] pt-3">
              <div className="text-sm">
                {Number(bundle.discount_percent) > 0 && (
                  <span className="mr-2 text-xs text-[var(--ph-text-faint)] line-through">
                    BDT {Number(bundle.subtotal).toLocaleString()}
                  </span>
                )}
                <span className="text-base font-bold text-[var(--ph-text)]">
                  BDT {Number(bundle.bundle_price).toLocaleString()}
                </span>
              </div>
              <button
                type="button"
                onClick={() => addBundle(bundle)}
                disabled={busy === bundle.id}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                style={{ backgroundColor: "var(--ph-accent)" }}
              >
                {busy === bundle.id ? <FiPackage /> : <FiShoppingCart />}
                {busy === bundle.id ? "Adding..." : "Add bundle"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BundlesContent;
