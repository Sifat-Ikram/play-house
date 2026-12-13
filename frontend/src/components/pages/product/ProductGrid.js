"use client";

import { FiPackage } from "react-icons/fi";
import ProductCard from "@/components/cards/ProductCard";
import { useLanguage } from "@/provider/LanguageProvider";

const ProductGrid = ({ products = [], isWholesale = false }) => {
  const { t } = useLanguage();

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-14 sm:py-20 md:py-28">
        <div
          className="w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center mb-3 sm:mb-4"
          style={{ backgroundColor: "var(--ph-primary-soft)" }}
        >
          <FiPackage
            className="text-xl sm:text-2xl md:text-3xl"
            style={{ color: "var(--ph-primary-dark)" }}
          />
        </div>
        <h2
          className="text-base sm:text-lg md:text-xl font-semibold text-[var(--ph-text)] mb-1 sm:mb-1.5"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {t("No products found")}
        </h2>
        <p
          className="text-xs sm:text-sm text-[var(--ph-text-soft)] max-w-sm"
          style={{ fontFamily: "var(--font-body)" }}
        >
          {t("Try adjusting or clearing your filters to see more toys.")}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:gap-4 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4 xl:gap-5 2xl:grid-cols-5">
      {products.map((product) => (
        <ProductCard
          key={product.inventory_id}
          product={product}
          isWholesale={isWholesale}
        />
      ))}
    </div>
  );
};

export default ProductGrid;
