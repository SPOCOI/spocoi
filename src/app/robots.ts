import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";


export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/account", "/chat", "/api", "/pret-test", "/dezabonare"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
