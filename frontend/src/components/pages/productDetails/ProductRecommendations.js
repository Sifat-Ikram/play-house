"use client";

import { useEffect, useState } from "react";
import ProductGrid from "@/components/pages/shared/ProductGrid";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const ProductRecommendations = ({ productId }) => {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!productId) return;
    let alive = true;
    fetch(`${baseUrl}/shop/recommendations/${productId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (alive && json?.data) setData(json.data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [productId]);

  if (!data) return null;

  const sections = [
    { title: "Frequently bought together", items: data.together || [] },
    { title: "Similar toys", items: data.similar || [] },
    { title: "You may also like", items: data.related || [] },
  ].filter((section) => section.items.length > 0);

  if (sections.length === 0) return null;

  return (
    <div className="mt-10 space-y-8 sm:mt-12">
      {sections.map((section) => (
        <section key={section.title}>
          <h2
            className="mb-3 text-lg font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {section.title}
          </h2>
          <ProductGrid items={section.items} />
        </section>
      ))}
    </div>
  );
};

export default ProductRecommendations;
