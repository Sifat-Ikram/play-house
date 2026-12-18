import { Suspense } from "react";
import TrackContent from "@/components/pages/track/TrackContent";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Track Order | Play House",
  description: "Track your Play House order status.",
};

export default function TrackPage() {
  return (
    <main className="min-h-screen bg-[var(--ph-bg)]">
      <Suspense fallback={null}>
        <TrackContent />
      </Suspense>
    </main>
  );
}
