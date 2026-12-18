import Banner from "@/components/pages/homePage/Banner";
import ShopByAge from "@/components/pages/homePage/ShopByAge";
import BrandSection from "@/components/pages/homePage/BrandSection";
import CategorySection from "@/components/pages/homePage/CategorySection";
import NewArrival from "@/components/pages/homePage/NewArrival";
import ShopByOccasion from "@/components/pages/homePage/ShopByOccasion";
import PlayHouseCTA from "@/components/pages/homePage/PlayHouseCTA";
import ShopByInterest from "@/components/pages/homePage/ShopByInterest";
import Testimonial from "@/components/pages/homePage/Testimonial";
import FeaturedCollection from "@/components/pages/homePage/FeaturedCollection";

export default function Home() {
  return (
    <div className="min-h-screen bg-[var(--ph-bg)]">
      <Banner />

      <div className="bg-[linear-gradient(to_bottom,var(--ph-bg)_0%,var(--ph-accent-soft)_35%,var(--ph-primary-soft)_70%,var(--ph-primary-soft)_100%)]">
        <CategorySection />
        <ShopByAge />
        <NewArrival />
        <PlayHouseCTA
          badge="Gift Finder"
          titleStart="Find the"
          highlight="perfect gift"
          titleEnd=" in seconds!"
          text="Tell us the age, interest, occasion and budget. We pick toys that fit."
          primaryHref="/gift-finder"
          primaryLabel="Open Gift Finder"
          secondaryHref="/product"
          secondaryLabel="Explore Toys"
          emoji="🧸"
          colour="#35EFF2"
        />
        <ShopByInterest />
        <FeaturedCollection />
        <ShopByOccasion />
        <BrandSection />
        <PlayHouseCTA />
        <Testimonial />
      </div>
    </div>
  );
}
