import type { MetadataRoute } from "next"
import { readDb } from "@/lib/server-db"

export const dynamic = "force-dynamic"

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com"
  const db = readDb()
  const now = new Date()

  return [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    ...db.products.map((p) => ({
      url: `${baseUrl}/urun/${p.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ]
}
