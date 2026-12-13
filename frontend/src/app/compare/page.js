import CompareContent from "@/components/pages/compare/CompareContent";

export const metadata = {
  title: "Compare Products | Play House",
  description: "Compare toys side by side at Play House.",
};

export default function ComparePage() {
  return (
    <main className="min-h-screen bg-[var(--ph-bg)]">
      <CompareContent />
    </main>
  );
}
