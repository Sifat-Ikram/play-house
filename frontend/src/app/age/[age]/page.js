import { notFound } from "next/navigation";
import ProductGrid from "@/components/pages/shared/ProductGrid";

const getApiBase = () =>
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const RANGES = {
  0: { min: 0, max: 2, label: "Baby toys (0-2 years)" },
  2: { min: 2, max: 4, label: "Toys for 2-4 years" },
  4: { min: 4, max: 6, label: "Toys for 4-6 years" },
  6: { min: 6, max: 8, label: "Toys for 6-8 years" },
  9: { min: 9, max: 12, label: "Toys for 9-12 years" },
};

export const dynamic = "force-dynamic";

const fetchProducts = async (range) => {
  try {
    const res = await fetch(
      `${getApiBase()}/product-listing?minAge=${range.min}&maxAge=${range.max}`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
};

export async function generateMetadata({ params }) {
  const { age } = await params;
  const range = RANGES[age];
  return {
    title: range ? `${range.label} | Play House` : "Toys by age | Play House",
    description: "Shop toys picked for your child's age.",
  };
}

export default async function AgeLandingPage({ params }) {
  const { age } = await params;
  const range = RANGES[age];
  if (!range) notFound();

  const products = await fetchProducts(range);

  return (
    <main className="ph-shell min-h-screen py-8 sm:py-12">
      <h1
        className="mb-2 text-2xl font-semibold text-[var(--ph-text)] sm:text-3xl"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {range.label}
      </h1>
      <p className="mb-6 text-sm text-[var(--ph-text-soft)]">
        Safe, fun toys chosen for this age group.
      </p>
      <ProductGrid items={products} emptyText="No toys in this age group yet." />
    </main>
  );
}
