import RegistryContent from "@/components/pages/registry/RegistryContent";

export const metadata = {
  title: "Gift Registry | Play House",
  description: "Make a toy wish list and share it with friends.",
};

export default function RegistryPage() {
  return (
    <main className="min-h-screen bg-[var(--ph-bg)]">
      <RegistryContent />
    </main>
  );
}
