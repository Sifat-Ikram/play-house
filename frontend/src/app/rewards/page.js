import RewardsContent from "@/components/pages/rewards/RewardsContent";

export const metadata = {
  title: "Rewards | Play House",
  description: "Your loyalty points and referral link.",
};

export default function RewardsPage() {
  return (
    <main className="min-h-screen bg-[var(--ph-bg)]">
      <RewardsContent />
    </main>
  );
}
