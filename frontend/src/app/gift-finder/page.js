import GiftFinderContent from "@/components/pages/giftFinder/GiftFinderContent";

export const metadata = {
  title: "Gift Finder | Play House",
  description: "Find a toy by age, interest, occasion and budget.",
};

export default function GiftFinderPage() {
  return (
    <main className="min-h-screen bg-[var(--ph-bg)]">
      <GiftFinderContent />
    </main>
  );
}
