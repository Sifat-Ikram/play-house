"use client";

import { FiShield, FiTrendingUp } from "react-icons/fi";

const ProductBenefits = ({ product }) => {
  const learning = product?.learning_benefits;
  const safety = product?.safety_info;

  if (!learning && !safety) return null;

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      {learning && (
        <section
          className="rounded-2xl border p-4 sm:p-5"
          style={{ borderColor: "var(--ph-border)", backgroundColor: "var(--ph-surface)" }}
        >
          <h2
            className="mb-2 flex items-center gap-2 text-sm font-bold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            <FiTrendingUp style={{ color: "var(--ph-accent)" }} /> Why children learn
            from it
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ph-text-soft)]">
            {learning}
          </p>
        </section>
      )}

      {safety && (
        <section
          className="rounded-2xl border p-4 sm:p-5"
          style={{ borderColor: "var(--ph-border)", backgroundColor: "var(--ph-surface)" }}
        >
          <h2
            className="mb-2 flex items-center gap-2 text-sm font-bold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            <FiShield style={{ color: "var(--ph-coral)" }} /> Safety information
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ph-text-soft)]">
            {safety}
          </p>
        </section>
      )}
    </div>
  );
};

export default ProductBenefits;
