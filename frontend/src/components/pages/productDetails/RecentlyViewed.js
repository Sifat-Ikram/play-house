"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { FiClock } from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const FALLBACK_IMAGE = "https://i.ibb.co.com/dsNfjCKm/download-14.jpg";

const RecentlyViewed = ({ productId }) => {
  const { authFetch, isLoggedIn, authLoading } = useAuth();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (authLoading || !isLoggedIn || !productId) return;

    let alive = true;
    (async () => {
      try {
        await authFetch(`${baseUrl}/shop/recently-viewed`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_id: Number(productId) }),
        });
        const res = await authFetch(`${baseUrl}/shop/recently-viewed?limit=8`);
        if (!res.ok) return;
        const json = await res.json();
        if (alive) {
          setItems((json.data || []).filter((row) => row.product_id !== Number(productId)).slice(0, 6));
        }
      } catch {
        // Quiet: this area simply stays empty.
      }
    })();

    return () => {
      alive = false;
    };
  }, [authFetch, authLoading, isLoggedIn, productId]);

  if (items.length === 0) return null;

  return (
    <section className="mt-10 sm:mt-12">
      <h2
        className="mb-3 flex items-center gap-2 text-lg font-semibold text-[var(--ph-text)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        <FiClock /> Recently viewed
      </h2>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {items.map((item) => (
          <Link
            key={item.product_id}
            href={`/productDetails/${encodeURIComponent(item.product_name)}`}
            className="w-36 shrink-0 rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-2.5 shadow-sm"
          >
            <div className="relative mb-2 aspect-square w-full overflow-hidden rounded-xl">
              <Image
                src={item.display_image_url || FALLBACK_IMAGE}
                alt={item.product_name}
                fill
                sizes="144px"
                className="object-cover"
              />
            </div>
            <p className="line-clamp-2 text-xs font-semibold text-[var(--ph-text)]">
              {item.product_name}
            </p>
            <p className="mt-1 text-xs font-bold text-[var(--ph-text)]">
              BDT {Number(item.selling_price).toLocaleString()}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default RecentlyViewed;
