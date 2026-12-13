import WishlistContent from "@/components/pages/wishlist/WishlistContent";

export const metadata = {
  title: "Wishlist | Play House",
  description: "The toys you saved at Play House.",
};

export default function WishlistPage() {
  return (
    <main className="min-h-screen bg-[var(--ph-bg)]">
      <WishlistContent />
    </main>
  );
}
