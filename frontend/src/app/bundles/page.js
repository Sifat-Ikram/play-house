import BundlesContent from "@/components/pages/bundles/BundlesContent";

export const metadata = {
  title: "Toy Bundles | Play House",
  description: "Ready-made toy sets at a lower price.",
};

export default function BundlesPage() {
  return (
    <main className="min-h-screen bg-[var(--ph-bg)]">
      <BundlesContent />
    </main>
  );
}
