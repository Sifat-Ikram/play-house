import { notFound } from "next/navigation";
import ProductGrid from "@/components/pages/shared/ProductGrid";

const getApiBase = () =>
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

export const dynamic = "force-dynamic";

const fetchCollection = async (slug) => {
  try {
    const res = await fetch(
      `${getApiBase()}/shop/collections/${encodeURIComponent(slug)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    const json = await res.json();
    return json.data || null;
  } catch {
    return null;
  }
};

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const collection = await fetchCollection(slug);
  return {
    title: collection ? `${collection.title} | Play House` : "Collection | Play House",
    description: collection?.description || "A curated toy collection.",
  };
}

export default async function CollectionPage({ params }) {
  const { slug } = await params;
  const collection = await fetchCollection(slug);
  if (!collection) notFound();

  return (
    <main className="ph-shell min-h-screen py-8 sm:py-12">
      <h1
        className="mb-2 text-2xl font-semibold text-[var(--ph-text)] sm:text-3xl"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {collection.title}
      </h1>
      {collection.description && (
        <p className="mb-6 max-w-2xl text-sm text-[var(--ph-text-soft)]">
          {collection.description}
        </p>
      )}
      <ProductGrid
        items={collection.products || []}
        emptyText="This collection is empty right now."
      />
    </main>
  );
}
