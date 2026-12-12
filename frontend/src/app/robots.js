export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/checkout",
          "/profile",
          "/orders",
          "/orderSuccess",
          "/forgot-password",
          "/reset-password",
          "/logIn",
          "/register",
        ],
      },
    ],
    sitemap: "https://play-house-phi.vercel.app/sitemap.xml",
    host: "https://play-house-phi.vercel.app",
  };
}
