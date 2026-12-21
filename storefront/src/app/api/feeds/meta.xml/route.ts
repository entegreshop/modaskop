import { NextResponse } from "next/server"
import { readDb } from "@/lib/server-db"

export const dynamic = "force-dynamic"

function escXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

/**
 * GET /api/feeds/meta.xml
 * Meta Commerce Catalog RSS 2.0 XML Feed.
 * Sends ONLY public regular selling price (never conditional unlock-only prices).
 */
export async function GET() {
  const db = readDb()
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com"

  const itemsXml: string[] = []
  for (const product of db.products) {
    const priceStr = `${(product.regularPriceKurus / 100).toFixed(2)} TRY`
    const mainImage = `${baseUrl}${product.images[0] || ""}`
    const additionalImages = product.images.slice(1)

    for (const v of product.variants) {
      const availability = v.stock > 0 ? "in stock" : "out of stock"
      const link = `${baseUrl}/urun/${product.slug}?beden=${encodeURIComponent(v.size)}`
      itemsXml.push(`    <item>
      <g:id>${escXml(v.id)}</g:id>
      <g:item_group_id>${escXml(product.id)}</g:item_group_id>
      <g:title>${escXml(`${product.title} - ${v.color} / ${v.size}`)}</g:title>
      <g:description>${escXml(product.description)}</g:description>
      <g:link>${escXml(link)}</g:link>
      <g:image_link>${escXml(mainImage)}</g:image_link>
${additionalImages
  .map((img) => `      <g:additional_image_link>${escXml(`${baseUrl}${img}`)}</g:additional_image_link>`)
  .join("\n")}
      <g:availability>${availability}</g:availability>
      <g:price>${priceStr}</g:price>
      <g:brand>MODASKOP</g:brand>
      <g:condition>new</g:condition>
      <g:size>${escXml(v.size)}</g:size>
      <g:color>${escXml(v.color)}</g:color>
      <g:gender>female</g:gender>
      <g:age_group>adult</g:age_group>
      <g:mpn>${escXml(v.sku)}</g:mpn>
    </item>`)
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>MODASKOP Ürün Kataloğu (Meta)</title>
    <link>${escXml(baseUrl)}</link>
    <description>MODASKOP Kadın Giyim ve Son Beden Fırsatları</description>
${itemsXml.join("\n")}
  </channel>
</rss>`

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}
