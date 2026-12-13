"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiX } from "react-icons/fi";
import { useLanguage } from "@/provider/LanguageProvider";
import { useWishlist } from "@/provider/WishlistProvider";

const FALLBACK_IMAGE = "https://i.ibb.co.com/dsNfjCKm/download-14.jpg";

// A small bar that follows the shopper until the comparison is opened.
export default function CompareBar() {
  const pathname = usePathname();
  const { compare, compareCount, removeCompare, clearCompare } = useWishlist();
  const { t } = useLanguage();

  if (compareCount === 0 || pathname === "/compare") return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2 pb-2 sm:px-4 sm:pb-4">
      <div className="pointer-events-auto mx-auto flex w-full max-w-3xl flex-wrap items-center gap-2 rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)]/95 p-2 shadow-[0_18px_45px_rgba(15,23,42,0.18)] backdrop-blur sm:gap-3 sm:p-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto sm:gap-2">
          {compare.map((item) => (
            <div
              key={item.id}
              className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[var(--ph-border)] sm:h-12 sm:w-12"
            >
              <Image
                src={item.image || FALLBACK_IMAGE}
                alt={item.name}
                fill
                sizes="48px"
                className="object-cover"
              />
              <button
                type="button"
                onClick={() => removeCompare(item.id)}
                aria-label={`Remove ${item.name} from comparison`}
                className="absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-bl-md bg-[var(--ph-coral)] text-white"
              >
                <FiX className="text-[9px]" />
              </button>
            </div>
          ))}
          <span
            className="whitespace-nowrap text-[10px] font-semibold text-[var(--ph-text-faint)] sm:text-xs"
            style={{ fontFamily: "var(--font-body)" }}
          >
            {compareCount}/4
          </span>
        </div>

        <Link
          href="/compare"
          className="rounded-full px-3 py-2 text-[11px] font-bold text-white shadow-sm sm:px-4 sm:text-xs"
          style={{ backgroundColor: "var(--ph-accent)", fontFamily: "var(--font-body)" }}
        >
          {t("Compare")} ({compareCount})
        </Link>

        <button
          type="button"
          onClick={clearCompare}
          className="px-1.5 text-[11px] font-semibold text-[var(--ph-text-soft)] hover:text-[var(--ph-coral)] sm:text-xs"
          style={{ fontFamily: "var(--font-body)" }}
        >
          {t("Clear")}
        </button>
      </div>
    </div>
  );
}
