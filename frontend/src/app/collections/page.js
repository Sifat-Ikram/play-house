import Link from "next/link";

const getApiBase = () =>
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

export const metadata = {
  title: "Toy Collections | Play House",
  description: "Curated toy collections for every kind of play.",
};

export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  let collections = [];
  try {
    const res = await fetch(`${getApiBase()}/shop/collections`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      collections = json.data || [];
    }
  } catch {
    // The page still renders with an empty state.
  }

  return (
    <main className="ph-shell min-h-screen py-8 sm:py-12">
      <h1
        className="mb-2 text-2xl font-semibold text-[var(--ph-text)] sm:text-3xl"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Curated collections
      </h1>
      <p className="mb-6 text-sm text-[var(--ph-text-soft)]">
        Hand-picked toy groups from the shop.
      </p>

      {collections.length === 0 ? (
        <p className="text-sm text-[var(--ph-text-faint)]">No collections yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((collection) => (
            <Link
              key={collection.id}
              href={`/collections/${collection.slug}`}
              className="rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <h2
                className="text-lg font-semibold text-[var(--ph-text)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {collection.title}
              </h2>
              <p className="mt-1 line-clamp-2 text-sm text-[var(--ph-text-soft)]">
                {collection.description || "A hand-picked set of toys."}
              </p>
              <p className="mt-3 text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                {collection.product_count} toy{collection.product_count === 1 ? "" : "s"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
