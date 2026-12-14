"use client";

import Image from "next/image";
import Link from "next/link";

const FALLBACK_IMAGE = "https://i.ibb.co.com/dsNfjCKm/download-14.jpg";

// Small shared card grid used by the collection, gift finder, bundle and
// recommendation areas. A row can be a listing row or a detail object.
const ProductGrid = ({ items = [], emptyText = "No toys to show yet." }) => {
  if (items.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-[var(--ph-text-faint)]">
        {emptyText}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5">
      {items.map((item) => {
        const id = item.product_id ?? item.id;
        const name = item.product_name ?? item.name;
        const price = item.selling_price ?? item.price;
        const image =
          item.display_image_url ||
          item.image ||
          item.inventory?.[0]?.images?.[0]?.image_url ||
          FALLBACK_IMAGE;

        return (
          <Link
            key={`${id}-${name}`}
            href={`/productDetails/${encodeURIComponent(name)}`}
            className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] shadow-sm transition-shadow hover:shadow-md"
          >
            <div
              className="relative aspect-square w-full overflow-hidden"
              style={{
                background:
                  "linear-gradient(to bottom, var(--ph-accent-soft), var(--ph-surface))",
              }}
            >
              <Image
                src={image}
                alt={name}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <div className="flex flex-1 flex-col gap-1 p-2.5 sm:p-3.5">
              <p
                className="truncate text-[10px] font-semibold uppercase tracking-wider sm:text-[11px]"
                style={{
                  color: "var(--ph-primary-dark)",
                  fontFamily: "var(--font-body)",
                }}
              >
                {item.brand_name || "Toy Store"}
              </p>
              <p
                className="line-clamp-2 text-sm font-semibold text-[var(--ph-text)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {name}
              </p>
              {price !== null && price !== undefined && (
                <p className="mt-auto text-sm font-bold text-[var(--ph-text)]">
                  BDT {Number(price).toLocaleString()}
                </p>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
};

export default ProductGrid;
