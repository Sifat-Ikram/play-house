import ProductDetailsContent from "@/components/pages/productDetails/ProductDetailsContent";
import ProductQuestions from "@/components/pages/productDetails/ProductQuestions";

const SITE_URL = "https://play-house-phi.vercel.app";

const getApiBase = () =>
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

// The route param can arrive still URL-encoded (for example
// "Electric%20Mercedes%20SUV%20Ride-On"), so decode it once before the API
// call. A raw name is passed through unchanged; a broken escape falls back.
const decodeName = (value) => {
  const raw = value ?? "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const fetchProduct = async (value) => {
  const name = decodeName(value);
  if (!name) return null;

  try {
    const res = await fetch(
      `${getApiBase()}/products/name/${encodeURIComponent(name)}`,
      { cache: "no-store" },
    );

    if (!res.ok) return null;

    const data = await res.json();
    if (data?.success === false) return null;

    return data?.data || null;
  } catch (error) {
    console.error("Error fetching product details:", error);
    return null;
  }
};

export async function generateMetadata({ params }) {
  const { name } = await params;
  const product = await fetchProduct(name);

  if (product) {
    const description =
      product.summary ||
      product.description?.slice(0, 155) ||
      `Buy ${product.name} at Play House.`;

    const image = product.inventory?.[0]?.images?.[0]?.image_url;

    return {
      title: product.name,
      description,
      alternates: {
        canonical: `/productDetails/${encodeURIComponent(decodeName(name))}`,
      },
      openGraph: {
        url: `/productDetails/${encodeURIComponent(decodeName(name))}`,
        title: product.name,
        description,
        type: "website",
        images: image ? [image] : [],
      },
      twitter: {
        card: "summary_large_image",
        title: product.name,
        description,
        images: image ? [image] : [],
      },
    };
  }

  return {
    title: "Product",
    description: "Discover toys made for little adventures at Play House.",
  };
}

export const dynamic = "force-dynamic";

export default async function ProductDetailsPage({ params }) {
  const { name } = await params;
  const product = await fetchProduct(name);

  let reviews = [];

  if (product?.id) {
    try {
      const res = await fetch(
        `${getApiBase()}/review/products/${product.id}/reviews`,
        { cache: "no-store" },
      );

      if (res.ok) {
        const data = await res.json();
        reviews = data?.data || [];
      }
    } catch (error) {
      console.error("Error fetching reviews:", error);
    }
  }

  let similarProducts = [];

  if (product?.brand_name) {
    try {
      const res = await fetch(
        `${getApiBase()}/product-listing?brand=${encodeURIComponent(
          product.brand_name,
        )}`,
        { cache: "no-store" },
      );

      if (res.ok) {
        const data = await res.json();

        similarProducts = (data?.data || []).filter(
          (item) => item.product_id !== product.id,
        );
      }
    } catch (error) {
      console.error("Error fetching similar products:", error);
    }
  }

  const productUrl = `${SITE_URL}/productDetails/${encodeURIComponent(
    decodeName(name),
  )}`;

  const structuredData = product
    ? [
        {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.summary || `Buy ${product.name} at Play House.`,
          image: product.inventory?.[0]?.images?.[0]?.image_url,
          brand: { "@type": "Brand", name: product.brand_name },
          offers: {
            "@type": "Offer",
            url: productUrl,
            priceCurrency: "BDT",
            price: product.inventory?.[0]?.selling_price,
            availability: product.inventory?.some(
              (i) => Number(i.stock_quantity) > 0,
            )
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          },
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Home",
              item: SITE_URL,
            },
            {
              "@type": "ListItem",
              position: 2,
              name: "Products",
              item: `${SITE_URL}/product`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: product.name,
              item: productUrl,
            },
          ],
        },
      ]
    : null;

  return (
    <main className="min-h-screen bg-[var(--ph-bg)]">
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <ProductDetailsContent
        product={product}
        reviews={reviews}
        similarProducts={similarProducts}
      />
      {product?.id && <ProductQuestions productId={product.id} />}
    </main>
  );
}
