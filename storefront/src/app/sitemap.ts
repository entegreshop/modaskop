import type { MetadataRoute } from "next"
import { readDb } from "@/lib/server-db"
import { ALL_CATEGORIES } from "@/data/products"
import { getCategoryUrlSlug } from "@/lib/category-urls"

export const dynamic = "force-dynamic"

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com"
  const db = readDb()
  const now = new Date()

  const categoryEntries: MetadataRoute.Sitemap = ALL_CATEGORIES.filter((c) => {
    if (c.key === "all") return false
    if (c.key === "unlockers" || c.key === "last-pieces") return true
    return db.products.some(
      (p) => p.isActive !== false && p.category === c.key && p.variants.some((v) => v.stock > 0)
    )
  }).map((c) => ({
    url: `${baseUrl}/kategori/${getCategoryUrlSlug(c.key) || c.key}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.9,
  }))

  return [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    ...categoryEntries,
    ...db.products
      .filter((p) => p.isActive !== false)
      .map((p) => ({
        url: `${baseUrl}/urun/${p.slug}`,
        lastModified: now,
        changeFrequency: "daily" as const,
        priority: 0.8,
      })),
  ]
}
