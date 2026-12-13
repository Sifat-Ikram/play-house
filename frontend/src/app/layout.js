import {
  Fredoka,
  Noto_Sans_Bengali,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import QueryProvider from "@/provider/QueryProvider";
import Footer from "@/components/Footer";
import { CartProvider } from "@/provider/CartProvider";
import CartDrawer from "@/components/cart/CartDrawer";
import { AuthProvider } from "@/provider/AuthProvider";
import { LanguageProvider } from "@/provider/LanguageProvider";
import { WishlistProvider } from "@/provider/WishlistProvider";
import CustomCursor from "@/components/ui/CustomCursor";
import ChromeGate from "@/components/ui/ChromeGate";
import CompareBar from "@/components/compare/CompareBar";

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

// English only site. The Bangla font is kept so old Bangla product text still renders.
const notoBengali = Noto_Sans_Bengali({
  variable: "--font-bengali",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

const SITE_URL = "https://play-house-phi.vercel.app";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Play House | A Little World of Wonder",
    template: "%s | Play House",
  },
  description:
    "Discover toys made for little adventures. Play House brings joy to every little heart.",
  keywords: [
    "toys Bangladesh",
    "kids toys",
    "educational toys",
    "baby toys",
    "toy shop Dhaka",
    "Play House",
  ],
  applicationName: "Play House",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  openGraph: {
    title: "Play House | A Little World of Wonder",
    description: "Discover toys made for little adventures.",
    siteName: "Play House",
    type: "website",
    url: SITE_URL,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Play House | A Little World of Wonder",
    description: "Discover toys made for little adventures.",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f5a623",
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Play House",
  url: SITE_URL,
  description: "Toys made for little adventures.",
  sameAs: [
    "https://facebook.com",
    "https://instagram.com",
    "https://x.com",
    "https://youtube.com",
  ],
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Play House",
  url: SITE_URL,
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/product?search={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${fredoka.variable} ${plusJakarta.variable} ${notoBengali.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--ph-bg)] text-[var(--ph-text)] font-[var(--font-body)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-[var(--ph-accent)] focus:px-5 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white"
        >
          Skip to main content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([organizationJsonLd, websiteJsonLd]).replace(
              /</g,
              "\\u003c",
            ),
          }}
        />
        <QueryProvider>
          <LanguageProvider>
            <AuthProvider>
              <CartProvider>
                <WishlistProvider>
                  <ChromeGate>
                    <Navbar />
                  </ChromeGate>
                  <div id="main-content" tabIndex={-1} className="outline-none">
                    {children}
                  </div>
                  <ChromeGate>
                    <Footer />
                  </ChromeGate>
                  <ChromeGate>
                    <CompareBar />
                  </ChromeGate>
                  <ChromeGate>
                    <CartDrawer />
                  </ChromeGate>
                  <ChromeGate>
                    <CustomCursor />
                  </ChromeGate>
                </WishlistProvider>
              </CartProvider>
            </AuthProvider>
          </LanguageProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
