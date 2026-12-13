"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { FiBarChart2, FiHeart, FiShoppingCart, FiTrash2 } from "react-icons/fi";
import { useLanguage } from "@/provider/LanguageProvider";
import { useWishlist } from "@/provider/WishlistProvider";
import { useCart } from "@/provider/CartProvider";
import { toastError, toastSuccess } from "@/lib/swal";

const FALLBACK_IMAGE = "https://i.ibb.co.com/dsNfjCKm/download-14.jpg";

const WishlistContent = () => {
  const { wishlist, wishlistCount, removeWishlist, clearWishlist, toggleCompare } =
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
        className="relative isolate overflow-hidden rounded-[24px] sm:rounded-[28px] mb-6 sm:mb-8"
        style={{ backgroundColor: "#FCD98C" }}
      >
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl"
          style={{ backgroundColor: "var(--ph-primary-dark)", opacity: 0.35 }}
        />
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-3 px-5 py-6 sm:px-8 sm:py-9">
          <div>
            <p
              className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] sm:text-xs"
              style={{
                color: "var(--ph-primary-dark)",
                fontFamily: "var(--font-body)",
              }}
            >
              {t("Wishlist")}
            </p>
            <h1
              className="text-2xl font-semibold text-[#1E2B2B] sm:text-3xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {t("Wishlist")} ({wishlistCount})
            </h1>
          </div>

          {wishlistCount > 0 && (
            <div className="flex items-center gap-2">
              <Link
                href="/product"
                className="rounded-full border border-[#1E2B2B]/15 bg-[var(--ph-surface)] px-4 py-2 text-xs font-bold text-[#1E2B2B]"
              >
                {t("Browse toys")}
              </Link>
              <button
                type="button"
                onClick={clearWishlist}
                className="rounded-full px-3 py-2 text-xs font-bold text-[var(--ph-coral)] hover:underline"
              >
                {t("Clear all")}
              </button>
            </div>
          )}
        </div>
      </section>

      {wishlistCount === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div
            className="mb-4 flex h-16 w-16 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--ph-primary-soft)" }}
          >
            <FiHeart
              className="text-2xl"
              style={{ color: "var(--ph-coral)" }}
            />
          </div>
          <h2
            className="mb-1.5 text-lg font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {t("Your wishlist is empty")}
          </h2>
          <p
            className="mb-5 text-sm text-[var(--ph-text-soft)]"
            style={{ fontFamily: "var(--font-body)" }}
          >
            {t("Save the products you love here.")}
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5">
          {wishlist.map((item) => (
            <div
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] shadow-sm"
            >
              <Link href={item.href} className="block">
                <div
                  className="relative aspect-square w-full overflow-hidden"
                  style={{
                    background:
                      "linear-gradient(to bottom, var(--ph-accent-soft), var(--ph-surface))",
                  }}
                >
                  <Image
                    src={item.image || FALLBACK_IMAGE}
                    alt={item.name}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    className="object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
              </Link>

              <div className="flex flex-1 flex-col gap-1 p-2.5 sm:p-3.5">
                <p
                  className="truncate text-[10px] font-semibold uppercase tracking-wider sm:text-[11px]"
                  style={{
                    color: "var(--ph-primary-dark)",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  {item.brand || "Toy Store"}
                </p>
                <Link
                  href={item.href}
                  className="line-clamp-2 text-sm font-semibold text-[var(--ph-text)] hover:underline"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {item.name}
                </Link>
                {item.price !== null && (
                  <p
                    className="text-sm font-bold text-[var(--ph-text)] sm:text-base"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    BDT {Number(item.price).toLocaleString()}
                  </p>
                )}

                <div className="mt-auto flex items-center gap-1.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleAddToCart(item)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full px-2 py-2 text-[11px] font-bold text-white sm:text-xs"
                    style={{ backgroundColor: "var(--ph-accent)" }}
                  >
                    <FiShoppingCart /> {t("Add to Cart")}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(item)}
                    aria-label={t("Add to compare")}
                    title={t("Add to compare")}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--ph-border)] text-[var(--ph-text-soft)] transition-colors hover:border-[var(--ph-accent)] hover:text-[var(--ph-accent)]"
                  >
                    <FiBarChart2 />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeWishlist(item.id)}
                    aria-label={t("Remove from wishlist")}
                    title={t("Remove from wishlist")}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--ph-border)] text-[var(--ph-coral)] transition-colors hover:bg-[var(--ph-coral)]/10"
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WishlistContent;
