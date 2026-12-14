import { notFound } from "next/navigation";
import RegistryGiftList from "@/components/pages/registry/RegistryGiftList";

const getApiBase = () =>
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

export const dynamic = "force-dynamic";

const fetchRegistry = async (slug) => {
  try {
    const res = await fetch(
      `${getApiBase()}/shop/registries/${encodeURIComponent(slug)}`,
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
  const registry = await fetchRegistry(slug);
  return {
    title: registry ? `${registry.title} | Play House` : "Gift Registry | Play House",
    description: registry?.message || "A toy gift registry at Play House.",
  };
}

export default async function PublicRegistryPage({ params }) {
  const { slug } = await params;
  const registry = await fetchRegistry(slug);
  if (!registry) notFound();

  const needed = (registry.items || []).filter(
    (item) => item.quantity_purchased < item.quantity_wanted,
  ).length;

  return (
    <main className="ph-shell min-h-screen py-8 sm:py-12">
      <section
        className="mb-6 rounded-[24px] px-5 py-7 sm:rounded-[28px] sm:px-8 sm:py-9"
        style={{ backgroundColor: "#FCD98C" }}
      >
        <p
          className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
          style={{ color: "var(--ph-primary-dark)", fontFamily: "var(--font-body)" }}
        >
          Gift registry
        </p>
        <h1
          className="text-2xl font-semibold text-[#1E2B2B] sm:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {registry.title}
        </h1>
        <p className="mt-1 text-sm text-[#1E2B2B]/70">
          {registry.child_name ? `For ${registry.child_name}. ` : ""}
          {registry.event_date
            ? `${new Date(registry.event_date).toLocaleDateString()}. `
            : ""}
          {needed} gift{needed === 1 ? "" : "s"} still needed.
        </p>
        {registry.message && (
          <p className="mt-2 max-w-2xl text-sm text-[#1E2B2B]/80">{registry.message}</p>
        )}
      </section>

      <RegistryGiftList slug={registry.slug} items={registry.items || []} />
    </main>
  );
}
