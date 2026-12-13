"use client";

import Image from "next/image";
import Link from "next/link";
import { FiBarChart2, FiShoppingCart, FiTrash2 } from "react-icons/fi";
import { useLanguage } from "@/provider/LanguageProvider";
import { useWishlist } from "@/provider/WishlistProvider";
import { useCart } from "@/provider/CartProvider";
import { toastError, toastSuccess } from "@/lib/swal";

const FALLBACK_IMAGE = "https://i.ibb.co.com/dsNfjCKm/download-14.jpg";

const ageLabel = (minAge, maxAge) => {
  if (minAge === null && maxAge === null) return "All ages";
  if (minAge !== null && maxAge !== null) return `${minAge} - ${maxAge} years`;
  if (minAge !== null) return `${minAge}+ years`;
  return `Up to ${maxAge} years`;
};

const CompareContent = () => {
  const { compare, compareCount, removeCompare, clearCompare, toggleWishlist } =
    useWishlist();
  const { addToCart } = useCart();
  const { t } = useLanguage();

  const handleAddToCart = async (item) => {
    if (!item.inventoryId) {
      toastError("This product is not available in a variant right now");
      return;
    }
    const ok = await addToCart(item.inventoryId, 1);
    if (ok) toastSuccess(`${item.name} added to cart`);
  };

  return (
    <div className="ph-shell py-6 sm:py-10">
      <section
        className="relative isolate mb-6 overflow-hidden rounded-[24px] sm:mb-8 sm:rounded-[28px]"
        style={{ backgroundColor: "#B9E6E3" }}
      >
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-3 px-5 py-6 sm:px-8 sm:py-9">
          <div>
            <p
              className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] sm:text-xs"
              style={{
                color: "var(--ph-accent-dark)",
                fontFamily: "var(--font-body)",
              }}
            >
              {t("Compare")}
            </p>
            <h1
              className="text-2xl font-semibold text-[#1E2B2B] sm:text-3xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {t("Compare products")} ({compareCount}/4)
            </h1>
          </div>

          {compareCount > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="rounded-full px-3 py-2 text-xs font-bold text-[var(--ph-coral)] hover:underline"
            >
              {t("Clear all")}
            </button>
          )}
        </div>
      </section>

      {compareCount === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div
            className="mb-4 flex h-16 w-16 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--ph-accent-soft)" }}
          >
            <FiBarChart2
              className="text-2xl"
              style={{ color: "var(--ph-accent)" }}
            />
          </div>
          <h2
            className="mb-1.5 text-lg font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {t("Select two or more products to compare.")}
          </h2>
          <p
            className="mb-5 text-sm text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            {t("Select up to 4 products to compare.")}
          </p>
          <Link
            href="/product"
            className="rounded-full px-6 py-3 text-sm font-bold text-white shadow-md"
            style={{ backgroundColor: "var(--ph-accent)" }}
          >
            {t("Browse toys")}
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] shadow-sm">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr>
                <th className="w-32 border-b border-[var(--ph-border)] p-3 text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)] sm:p-4">
                  {t("Product")}
                </th>
                {compare.map((item) => (
                  <th
                    key={item.id}
                    className="min-w-[160px] border-b border-l border-[var(--ph-border)] p-3 align-top sm:p-4"
                  >
                    <div className="relative mx-auto mb-2 h-24 w-24 overflow-hidden rounded-xl border border-[var(--ph-border)] sm:h-28 sm:w-28">
                      <Image
                        src={item.image || FALLBACK_IMAGE}
                        alt={item.name}
                        fill
                        sizes="112px"
                        className="object-cover"
                      />
                    </div>
                    <Link
                      href={item.href}
                      className="line-clamp-2 text-sm font-semibold text-[var(--ph-text)] hover:underline"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {item.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeCompare(item.id)}
                      aria-label={t("Remove from compare")}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ph-coral)] hover:underline"
                    >
                      <FiTrash2 className="text-xs" /> {t("Remove from compare")}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                { label: t("Brand"), value: (item) => item.brand || "—" },
                { label: t("Category"), value: (item) => item.category || "—" },
                {
                  label: t("Price"),
                  value: (item) =>
                    item.price === null
                      ? "—"
                      : `BDT ${Number(item.price).toLocaleString()}`,
                },
                {
                  label: t("Age"),
                  value: (item) => ageLabel(item.minAge, item.maxAge),
                },
              ].map((row) => (
                <tr key={row.label}>
                  <th className="border-t border-[var(--ph-border)] p-3 text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)] sm:p-4">
                    {row.label}
                  </th>
                  {compare.map((item) => (
                    <td
                      key={item.id}
                      className="border-l border-t border-[var(--ph-border)] p-3 text-sm text-[var(--ph-text)] sm:p-4"
                      style={{ fontFamily: "var(--font-body)" }}
                    >
                      {row.value(item)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <th className="border-t border-[var(--ph-border)] p-3 sm:p-4" />
                {compare.map((item) => (
                  <td
                    key={item.id}
                    className="border-l border-t border-[var(--ph-border)] p-3 sm:p-4"
                  >
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddToCart(item)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold text-white"
                        style={{ backgroundColor: "var(--ph-accent)" }}
                      >
                        <FiShoppingCart /> {t("Add to Cart")}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(item)}
                        className="rounded-full border border-[var(--ph-border)] px-3 py-2 text-xs font-bold text-[var(--ph-text-soft)] hover:border-[var(--ph-coral)] hover:text-[var(--ph-coral)]"
                      >
                        {t("Add to wishlist")}
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CompareContent;
