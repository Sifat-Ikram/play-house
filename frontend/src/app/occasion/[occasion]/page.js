import ProductGrid from "@/components/pages/shared/ProductGrid";

const getApiBase = () =>
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

export const dynamic = "force-dynamic";

const titleOf = (value) =>
  String(value || "")
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const fetchProducts = async (occasion) => {
  try {
    const res = await fetch(
      `${getApiBase()}/product-listing?occasion=${encodeURIComponent(occasion)}`,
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
  const { occasion } = await params;
  return {
    title: `${titleOf(occasion)} toys | Play House`,
    description: `Toy gifts for ${titleOf(occasion)}.`,
  };
}

export default async function OccasionLandingPage({ params }) {
  const { occasion } = await params;
  const products = await fetchProducts(occasion);

  return (
    <main className="ph-shell min-h-screen py-8 sm:py-12">
      <h1
        className="mb-2 text-2xl font-semibold text-[var(--ph-text)] sm:text-3xl"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Toys for {titleOf(occasion)}
      </h1>
      <p className="mb-6 text-sm text-[var(--ph-text-soft)]">
        Gift ideas for this occasion.
      </p>
      <ProductGrid items={products} emptyText="No toys for this occasion yet." />
    </main>
  );
}
